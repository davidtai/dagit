import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { loadRegistry, saveRegistry, registerRepo, getRepo, RegistryData } from './repo-registry.js';

const TEST_REGISTRY_PATH = path.join('/tmp', 'test-dagit-registry', 'repos.json');

describe('Repo Registry', () => {
  beforeEach(async () => {
    // Ensure test directory is clean
    const dir = path.dirname(TEST_REGISTRY_PATH);
    if (fs.existsSync(dir)) {
      await fs.promises.rm(dir, { recursive: true, force: true });
    }
  });

  afterEach(async () => {
    const dir = path.dirname(TEST_REGISTRY_PATH);
    if (fs.existsSync(dir)) {
      await fs.promises.rm(dir, { recursive: true, force: true });
    }
  });

  it('should create registry file if not exists', async () => {
    const registry = await loadRegistry(TEST_REGISTRY_PATH);
    expect(registry).toEqual({ repositories: {} });
    expect(fs.existsSync(TEST_REGISTRY_PATH)).toBe(true);
  });

  it('should save and load registry', async () => {
    const data: RegistryData = { repositories: { 'test-repo': { source: '/path', databases: [{ name: 'test-repo', address: '/orbitdb/123' }], rootCommit: 'abcdef1', ingestedAt: 'now' } } };
    await saveRegistry(TEST_REGISTRY_PATH, data);
    const loaded = await loadRegistry(TEST_REGISTRY_PATH);
    expect(loaded).toEqual(data);
  });

  it('should register and retrieve repo', async () => {
    await registerRepo(TEST_REGISTRY_PATH, 'my-repo', '/my/source', [{ name: 'my-repo', address: '/orbitdb/addr123' }], 'roothash123', undefined);
    const repo = await getRepo(TEST_REGISTRY_PATH, 'my-repo');
    expect(repo).toBeDefined();
    expect(repo!.source).toBe('/my/source');
    expect(repo!.databases).toEqual([{ name: 'my-repo', address: '/orbitdb/addr123' }]);
    expect(repo!.rootCommit).toBe('roothash123');
  });

  it('should return undefined for non-existent repo', async () => {
    await loadRegistry(TEST_REGISTRY_PATH); // Ensure file exists
    const repo = await getRepo(TEST_REGISTRY_PATH, 'non-existent');
    expect(repo).toBeUndefined();
  });
});
