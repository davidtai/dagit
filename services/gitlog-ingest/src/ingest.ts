import { fetchGitHistory } from './git.js';
import { createOrbitDBContext } from './orbit-context.js';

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
  const { ipfs, orbitdb, stop } = await createOrbitDBContext();

  console.log(`Opening database: ${repoName}...`);
  const db = await orbitdb.open(repoName, { type: 'events' }); // Using 'events' (log) database

  console.log(`Ingesting commits into OrbitDB address: ${db.address}`);

  for (const commit of log.all) {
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

  await db.close();
  await stop();

  await cleanup();
}
