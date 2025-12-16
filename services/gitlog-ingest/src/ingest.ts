/**
 * @license MIT
 * Copyright (c) 2024 Tea Association
 */
import { fetchGitHistory } from './git.js';
import { createOrbitDBContext, OrbitDBContext } from './orbit-context.js';
import { getRepo, registerRepo, DatabaseChunk } from './repo-registry.js';
import { config, CommitDoc } from 'dagit-config';
import { IPFSClient } from 'dagit-core';



export async function ingest(source: string, dbNameOverride?: string, existingContext?: OrbitDBContext) {
  // Fetch git history
  const { repoName: baseRepoName, log, cleanup } = await fetchGitHistory(source);

  const rootCommit = log.all.length > 0 ? log.all[log.all.length - 1] : null;
  const rootHash = rootCommit ? rootCommit.hash.substring(0, 7) : 'empty';

  let repoName = dbNameOverride;
  if (!repoName) {
    // Using root hash to uniquely identify this repo instance
    repoName = `${baseRepoName}-${rootHash}`;
    console.log(`No name override provided. Generated unique name: ${repoName}`);
  }

  // Use existing context or create new one
  const ownContext = !existingContext;
  const { ipfs, orbitdb, stop, remotePinner } = existingContext || await createOrbitDBContext();

  // Check registry for existing entry
  const existingEntry = await getRepo(config.registry.path, repoName);

  let databases: DatabaseChunk[] = [];
  let knownHashes = new Set<string>();

  if (existingEntry && existingEntry.databases && existingEntry.databases.length > 0) {
    console.log(`Found existing entry for ${repoName} with ${existingEntry.databases.length} databases.`);
    databases = [...existingEntry.databases];

    // Aggressively load all known hashes to avoid duplicates
    // We only need to check the last few chunks effectively, but let's be safe.
    for (const dbChunk of databases) {
      try {
        const db = await orbitdb.open(dbChunk.address);
        const allEvents = await db.all();
        for (const e of allEvents) {
          if (e.value && e.value.hash) {
            knownHashes.add(e.value.hash);
          }
        }
        // Don't close immediately, we might need the last one.
        // Actually, we'll close 'em to save resources, and re-open the last one if needed.
        await db.close();
      } catch (err) {
        console.warn(`Failed to read existing chunk ${dbChunk.name}:`, err);
      }
    }
  }

  console.log(`Found ${knownHashes.size} existing commits in registry completely.`);

  // Filter new commits
  // log.all is usually sorted Recent -> Old (git log default).
  // We want to ingest Old -> Recent to maintain "append" semantics for chunks.
  const newCommits = log.all
    .filter(commit => !knownHashes.has(commit.hash))
    .reverse();

  console.log(`Found ${newCommits.length} new commits to ingest.`);

  if (newCommits.length === 0) {
    console.log('No new commits to ingest.');
  } else {
    // We have new commits. We need to append them to the last chunk, or create new chunks.
    let currentDb: any;
    let currentDbCount = 0;
    let currentDbName = '';

    // Check last chunk
    if (databases.length > 0) {
      const lastChunkBlock = databases[databases.length - 1];
      console.log(`Checking last chunk: ${lastChunkBlock.name}`);
      try {
        currentDb = await orbitdb.open(lastChunkBlock.address);
        const all = await currentDb.all();
        currentDbCount = all.length;
        currentDbName = lastChunkBlock.name;
        console.log(`Last chunk has ${currentDbCount} entries.`);
      } catch (err) {
        console.error("Failed to open last chunk, starting fresh chunk", err);
      }
    }

    // Determine chunk size: existing repo config > system config > default 1000
    const systemChunkSize = config.gitlog?.chunkSize || 1000;
    const MAX_PER_CHUNK = existingEntry?.chunkSize || systemChunkSize;

    let processedCount = 0;
    const totalCommits = newCommits.length;
    let lastLoggedTime = Date.now();

    for (const commit of newCommits) {
      // If we don't have a DB or the current one is full, create a new one
      if (!currentDb || currentDbCount >= MAX_PER_CHUNK) {
        if (currentDb) {
          await currentDb.close();
        }

        // Create new chunk
        const chunkIndex = databases.length;
        // Check if last chunk was empty/failed? No, we assume linear.
        // If databases is empty, index is 0.
        currentDbName = `${repoName}-${chunkIndex}`;
        console.log(`Creating new database chunk: ${currentDbName}`);

        currentDb = await orbitdb.open(currentDbName, { type: 'events' });
        currentDbCount = 0;

        databases.push({
          name: currentDbName,
          address: currentDb.address.toString()
        });
      }

      const doc: CommitDoc = {
        hash: commit.hash,
        parent: commit.parent || null,
        author: commit.author,
        date: commit.date,
        message: commit.message
      };

      await currentDb.add(doc);
      currentDbCount++;
      processedCount++;

      const now = Date.now();
      if (now - lastLoggedTime > 3000) {
        console.log(`Ingested ${processedCount} / ${totalCommits} commits...`);
        lastLoggedTime = now;
      }
    }

    if (currentDb) {
      // Ensure the registry is updated with the final address of the loop (though address shouldn't change for orbitdb unless access controller changes, but good practice if we were using a different store)
      // Actually, databases array already has the address.
      await currentDb.close();
    }

    // Update Registry
    // We persist the chunk size used for this repo so future ingests respect it.
    await registerRepo(config.registry.path, repoName, source, databases, rootHash, MAX_PER_CHUNK);
    console.log(`Updated registry. Repo now has ${databases.length} chunks.`);
  }

  // Cleanup
  if (ownContext) {
    await stop();
  }
  await cleanup();

  return { repoName, databases };
}
