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
    const data: RegistryData = { repositories: { 'test-repo': { source: '/path', address: '/orbitdb/123', ingestedAt: 'now' } } };
    await saveRegistry(TEST_REGISTRY_PATH, data);
    const loaded = await loadRegistry(TEST_REGISTRY_PATH);
    expect(loaded).toEqual(data);
  });

  it('should register and retrieve repo', async () => {
    await registerRepo(TEST_REGISTRY_PATH, 'my-repo', '/my/source', '/orbitdb/addr123');
    const repo = await getRepo(TEST_REGISTRY_PATH, 'my-repo');
    expect(repo).toBeDefined();
    expect(repo!.source).toBe('/my/source');
    expect(repo!.address).toBe('/orbitdb/addr123');
  });

  it('should return undefined for non-existent repo', async () => {
    await loadRegistry(TEST_REGISTRY_PATH); // Ensure file exists
    const repo = await getRepo(TEST_REGISTRY_PATH, 'non-existent');
    expect(repo).toBeUndefined();
  });
});
