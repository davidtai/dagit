import { describe, it, expect } from 'vitest';
import 'dotenv/config';
import * as path from 'path';
import { fetchGitHistory } from './git.js';

// Get the dagit root (two levels up from gitlog-ingest)
import { fileURLToPath } from 'url';

// Get the dagit root (two levels up from gitlog-ingest/src, wait no... services/gitlog-ingest/src)
// ../.. from src brings to services/gitlog-ingest
// ../../.. from src brings to projects/dagit (root)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_PATH = path.resolve(__dirname, '../../..');

describe('fetchGitHistory', () => {
  it('should fetch git history from local repo', async () => {
    const { repoName, log, cleanup } = await fetchGitHistory(REPO_PATH);

    expect(repoName).toBeTruthy();
    expect(log.total).toBeGreaterThan(0);
    expect(log.all.length).toBeGreaterThan(0);

    // Verify commit structure
    const firstCommit = log.all[0];
    expect(firstCommit.hash).toBeTruthy();
    expect(firstCommit.author).toBeTruthy();
    expect(firstCommit.date).toBeTruthy();

    await cleanup();
  });
});
