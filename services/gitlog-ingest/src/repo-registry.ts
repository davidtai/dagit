/**
 * @license MIT
 * Copyright (c) 2024 Tea Association
 */
import * as fs from 'fs';
import * as path from 'path';

export interface RepoEntry {
  source: string;
  address: string;
  ingestedAt: string;
}

export interface RegistryData {
  repositories: Record<string, RepoEntry>;
}

const DEFAULT_REGISTRY: RegistryData = { repositories: {} };

export async function loadRegistry(registryPath: string): Promise<RegistryData> {
  try {
    const data = await fs.promises.readFile(registryPath, 'utf-8');
    return JSON.parse(data) as RegistryData;
  } catch (err: any) {
    if (err.code === 'ENOENT') {
      // File doesn't exist, create it with default structure
      await saveRegistry(registryPath, DEFAULT_REGISTRY);
      return DEFAULT_REGISTRY;
    }
    throw err;
  }
}

export async function saveRegistry(registryPath: string, data: RegistryData): Promise<void> {
  const dir = path.dirname(registryPath);
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(registryPath, JSON.stringify(data, null, 2), 'utf-8');
}

export async function registerRepo(
  registryPath: string,
  dbName: string,
  source: string,
  address: string
): Promise<void> {
  const registry = await loadRegistry(registryPath);
  registry.repositories[dbName] = {
    source,
    address,
    ingestedAt: new Date().toISOString()
  };
  await saveRegistry(registryPath, registry);
}

export async function getRepo(registryPath: string, dbName: string): Promise<RepoEntry | undefined> {
  const registry = await loadRegistry(registryPath);
  return registry.repositories[dbName];
}
