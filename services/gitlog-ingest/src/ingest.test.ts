import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import 'dotenv/config';
import * as path from 'path';
import { fetchGitHistory } from './git.js';
import { createOrbitDBContext } from './orbit-context.js';

import * as fs from 'fs';
import { createHeliaNode } from './helia-node.js';
import { HeliaClient } from './ipfs-client.js';
import { generateKeyPair } from '@libp2p/crypto/keys';

// Get the dagit root (two levels up from gitlog-ingest)
import { fileURLToPath } from 'url';

// Get the dagit root (two levels up from gitlog-ingest/src -> services -> root)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_PATH = path.resolve(__dirname, '../../..');

describe('ingest (e2e)', () => {
  let verifierClient: HeliaClient;
  let verifierDir: string;
  let ingestorDir: string;

  beforeEach(async () => {
    verifierDir = './test-verifier-' + Date.now();
    ingestorDir = './test-ingestor-' + Date.now();
  });

  afterEach(async () => {
    if (verifierClient) {
      await verifierClient.stop();
    }
    if (fs.existsSync(verifierDir)) {
      fs.rmSync(verifierDir, { recursive: true, force: true });
    }
    if (fs.existsSync(ingestorDir)) {
      fs.rmSync(ingestorDir, { recursive: true, force: true });
    }
  });

  it('should ingest local git repo into OrbitDB and verify on second node', async () => {
    // 1. Setup Verifier Node
    const key1 = await generateKeyPair('Ed25519');
    const verifierHelia = await createHeliaNode({
      blockstorePath: path.join(verifierDir, 'blocks'),
      datastorePath: path.join(verifierDir, 'data'),
      privateKey: key1
    });
    verifierClient = new HeliaClient(verifierHelia);

    // Fetch git history
    const { repoName: baseRepoName, log, cleanup } = await fetchGitHistory(REPO_PATH);

    const rootCommit = log.all.length > 0 ? log.all[log.all.length - 1] : null;
    const rootHash = rootCommit ? rootCommit.hash.substring(0, 7) : 'empty';
    const repoName = `test-${baseRepoName}-${rootHash}-${Date.now()}`;

    // 2. Create OrbitDB context (Ingestor)
    const key2 = await generateKeyPair('Ed25519');
    const helia = await createHeliaNode({
      blockstorePath: path.join(ingestorDir, 'blocks'),
      datastorePath: path.join(ingestorDir, 'data'),
      tcpPort: 0,
      wsPort: 0,
      privateKey: key2
    });
    const { ipfs, orbitdb, stop } = await createOrbitDBContext(ingestorDir, [], helia);
    const ingestorClient = new HeliaClient(ipfs);

    // 3. Connect Verifier to Ingestor
    console.log('Connecting Verifier to Ingestor...');
    await verifierClient.dial(ingestorClient);
    console.log('✅ Connected!');

    // Open database and ingest first 5 commits
    const db = await orbitdb.open(repoName, { type: 'events' });
    const commitsToIngest = log.all.slice(0, 5);
    const firstCommitHash = commitsToIngest[0].hash;

    console.log('Ingesting commits...');
    for (const commit of commitsToIngest) {
      const { hash } = await db.add({
        hash: commit.hash,
        parent: commit.parent || null,
        author: commit.author,
        date: commit.date,
        message: commit.message
      });
      // console.log(`Added ${commit.hash} as ${hash}`);
    }

    // Verify data logic on Ingestor
    const entries = await db.all();
    expect(entries.length).toBe(commitsToIngest.length);

    // 4. Verify availability on Verifier Node (Content Verification)
    // We want to check if the DB head or some content is accessible.
    // Let's check if we can replicate the DB or just fetch a block if we knew the CID.
    // Since we don't have the CIDs of the blocks easily without digging into OrbitDB internals (it returns Entry hash),
    // let's try to sync the DB or just cat a known file if we added a file.
    // Attempting to sync DB on verifier:

    // We need OrbitDB on verifier to sync OrbitDB.
    // Creating OrbitDB on verifier might be overkill unless we refactor OrbitDB context to accept helia node (which I did!).



    // Let's implement Option A (OrbitDB Sync) as it's the robust "User verified" way for a DB app.
    // I need to import `createOrbitDB` dynamically or statically. `orbit-context.ts` has it.
    // I can reuse `createOrbitDB` from `@orbitdb/core`.

    console.log('Startup OrbitDB on Verifier to sync...');
    const { createOrbitDB } = await import('@orbitdb/core');
    const verifierOrbitDB = await createOrbitDB({ ipfs: verifierHelia, directory: path.join(verifierDir, 'orbitdb') });

    console.log(`Opening remote DB: ${db.address}`);
    const verifierDb = await verifierOrbitDB.open(db.address);

    console.log('Waiting for replication...');
    // We expect at least one entry to sync
    const start = Date.now();
    let synced = false;
    while (Date.now() - start < 5000) {
      if ((await verifierDb.all()).length === commitsToIngest.length) {
        synced = true;
        break;
      }
      await new Promise(r => setTimeout(r, 100));
    }

    expect(synced).toBe(true);
    console.log('✅ Verifier successfully synced the database!');

    await verifierDb.close();
    await verifierOrbitDB.stop();

    // Cleanup - add delay to allow async operations to complete
    await db.close();
    await new Promise(resolve => setTimeout(resolve, 500));
    await stop();
    await cleanup();
  }, 30000); // Incremented timeout
});
