/**
 * @license MIT
 * Copyright (c) 2024 Tea Association
 */
import { config } from 'dagit-config';
import { loadRegistry, saveRegistry } from '../repo-registry.js';

async function main() {
  console.log('Starting migration to add chunk size to repos...');
  const registryPath = config.registry.path;
  console.log(`Registry path: ${registryPath}`);

  try {
    const registry = await loadRegistry(registryPath);
    let updatedCount = 0;

    for (const [name, repo] of Object.entries(registry.repositories)) {
      if (repo.chunkSize === undefined) {
        console.log(`Updating repo ${name} with chunk size 1000`);
        // We retroactively set it to 1000 since that was the hardcoded default before this change.
        repo.chunkSize = 1000;
        updatedCount++;
      } else {
        console.log(`Repo ${name} already has chunk size ${repo.chunkSize}`);
      }
    }

    if (updatedCount > 0) {
      await saveRegistry(registryPath, registry);
      console.log(`Successfully updated ${updatedCount} repositories.`);
    } else {
      console.log('No repositories needed updating.');
    }

  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

main().catch(console.error);
