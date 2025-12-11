/**
 * @license MIT
 * Copyright (c) 2024 Tea Association
 */
import { simpleGit, SimpleGit } from 'simple-git';
import * as fs from 'fs';
import * as path from 'path';

export interface FetchedGitData {
  repoName: string;
  log: any; // Using any for simple-git log type as it's complex to import just the type
  cleanup: () => Promise<void>;
}

export async function fetchGitHistory(source: string): Promise<FetchedGitData> {
  const isUrl = source.startsWith('http') || source.startsWith('git@');
  let repoName = path.basename(source, '.git');
  let gitDir = source;
  let cleanup = async () => { };

  if (isUrl) {
    gitDir = path.join('/tmp', 'dagit-ingest', repoName + '-' + Date.now());
    await fs.promises.mkdir(gitDir, { recursive: true });
    console.log(`Cloning ${source} to ${gitDir}...`);
    await simpleGit().clone(source, gitDir);

    cleanup = async () => {
      console.log('Cleaning up temp directory...');
      await fs.promises.rm(gitDir, { recursive: true, force: true });
    };
  }

  const git: SimpleGit = simpleGit(gitDir);
  const log = await git.log({ format: { hash: '%H', parent: '%P', author: '%an', date: '%aI', message: '%s' } });

  console.log(`Found ${log.total} commits.`);

  // If it's a temp clone, we might need a better repoName strategy if not provided,
  // but the caller calculates the unique name.
  // We will return the base repoName derived from source.

  return { repoName, log, cleanup };
}
