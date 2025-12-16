import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as path from 'path';
import * as fs from 'fs';
import { ingest } from './ingest.js';
import { createOrbitDBContext } from './orbit-context.js';
import { createHeliaNode } from './helia-node.js';

// Mock git module
vi.mock('./git.js', () => ({
  fetchGitHistory: vi.fn()
}));

vi.mock('dagit-config', async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    config: {
      ...actual.config,
      gitlog: {
        ...actual.config?.gitlog,
        chunkSize: 1000
      }
    }
  };
});

import { fetchGitHistory } from './git.js';

describe('ingest splitting logic', () => {
  let testDir: string;

  beforeEach(() => {
    testDir = './test-split-' + Date.now();
  });

  afterEach(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  it('should split > 1000 commits into multiple database chunks', async () => {
    // Generate 150 mock commits
    // git log returns recent -> old usually.
    // Ingest logic reverses it to old -> recent.
    // So let's provide 1500 commits: Commit 1500 (Recent) -> Commit 1 (Old)
    const commits = [];
    for (let i = 1500; i >= 1; i--) {
      commits.push({
        hash: `hash-${i}`,
        parent: i > 1 ? `hash-${i - 1}` : null,
        author: { name: 'Test User', email: 'test@example.com' },
        date: new Date().toISOString(),
        message: `Commit ${i}`
      });
    }

    (fetchGitHistory as any).mockResolvedValue({
      repoName: 'mock-repo',
      log: { all: commits },
      cleanup: vi.fn()
    });

    // Create Helia with unique paths and random ports
    const helia = await createHeliaNode({
      blockstorePath: path.join(testDir, 'blocks'),
      datastorePath: path.join(testDir, 'data'),
      tcpPort: 0,
      wsPort: 0
    });

    // Create context
    const context = await createOrbitDBContext(testDir, [], helia);
    const { orbitdb, stop } = context;

    // Run ingest with custom context
    const dbName = `mock-repo-db-${Date.now()}`;
    const result = await ingest('/mock/source', dbName, context);

    expect(result.repoName).toBeDefined();
    expect(result.databases).toBeDefined();

    // Should have 2 chunks: 1000 + 500
    expect(result.databases.length).toBe(2);
    expect(result.databases[0].name).toBe(`${dbName}-0`);
    expect(result.databases[1].name).toBe(`${dbName}-1`);

    // Verify chunk contents
    // We already have open context (ingest didn't close ours because we passed it?)
    // Ingest logic:
    // // Only stop context if we created it
    // if (ownContext) { await stop(); }

    // So context is still open. We can inspect DBs.

    const db0 = await orbitdb.open(result.databases[0].address);
    const db0Entries = await db0.all();
    expect(db0Entries.length).toBe(1000);
    // last entry of db0 should be Commit 1000 (hash-1000)
    // ingest processes Old->Recent (Commit 1 -> Commit 1500)
    // db0 should have Commit 1 to Commit 1000.
    const db0Hashes = new Set(db0Entries.map(e => e.value.hash));
    expect(db0Hashes.has('hash-1')).toBe(true);
    expect(db0Hashes.has('hash-1000')).toBe(true);
    // db0 should NOT have hash-1001
    expect(db0Hashes.has('hash-1001')).toBe(false);

    const db1 = await orbitdb.open(result.databases[1].address);
    const db1Entries = await db1.all();
    expect(db1Entries.length).toBe(500);
    const db1Hashes = new Set(db1Entries.map(e => e.value.hash));
    expect(db1Hashes.has('hash-1001')).toBe(true);
    expect(db1Hashes.has('hash-1500')).toBe(true);

    await db0.close();
    await db1.close();

    // Cleanup
    await stop();
    // await cleanup(); // orbit-context doesn't return cleanup, ingest returns it but only from fetchGitHistory?
    // Wait, createOrbitDBContext returns { ..., stop, remotePinner }.
    // ingest calls cleanup() from fetchGitHistory.

  }, 30000);
});
