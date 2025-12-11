/**
 * @license MIT
 * Copyright (c) 2024 Tea Association
 */
import { fetchGitHistory } from './git.js';
import { createOrbitDBContext } from './orbit-context.js';
import { getRepo, registerRepo } from './repo-registry.js';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Registry path relative to the project root
const REGISTRY_PATH = path.resolve(__dirname, '../../../.dagit/repos.json');

interface CommitDoc {
  hash: string;
  parent: string | null;
  author: string;
  date: string;
  message: string;
}

export async function ingest(source: string, dbNameOverride?: string) {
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

  // Initialize Helia & OrbitDB
  const { ipfs, orbitdb, stop, remotePinner } = await createOrbitDBContext();

  // Check registry for existing entry
  const existingEntry = await getRepo(REGISTRY_PATH, repoName);
  let db;
  if (existingEntry) {
    console.log(`Found existing entry for ${repoName} in registry. Reopening by address: ${existingEntry.address}`);
    db = await orbitdb.open(existingEntry.address);
  } else {
    console.log(`Opening database by name: ${repoName}...`);
    db = await orbitdb.open(repoName, { type: 'events' }); // Using 'events' (log) database
    // Register the new database
    await registerRepo(REGISTRY_PATH, repoName, source, db.address.toString());
    console.log(`Registered new database: ${repoName} -> ${db.address}`);
  }

  console.log(`Ingesting commits into OrbitDB address: ${db.address}`);

  // Fetch all existing entries to check for duplicates
  const allEvents = await db.all();
  const existingHashes = new Set(allEvents.map((e: any) => e.value.hash));
  console.log(`Found ${existingHashes.size} existing commits in database.`);

  const newCommits = log.all.filter(commit => !existingHashes.has(commit.hash));
  console.log(`Found ${newCommits.length} new commits to ingest.`);

  for (const commit of newCommits) {
    const doc: CommitDoc = {
      hash: commit.hash,
      parent: commit.parent || null, // simple-git might return empty string or array
      author: commit.author,
      date: commit.date,
      message: commit.message
    };
    await db.add(doc);
  }

  console.log('Ingestion complete!');
  console.log(`Database Address: ${db.address}`);

  if (remotePinner) {
    try {
      console.log('Pinning database heads on remote pinner...');
      const heads = await db.log.heads();
      for (const head of heads) {
        await remotePinner.pin(head.hash);
      }
      console.log('Successfully pinned heads on remote pinner.');
    } catch (err) {
      console.error('Failed to pin database heads on remote pinner:', err);
    }
  }

  await db.close();
  await stop();

  await cleanup();
}
