#!/usr/bin/env node
/**
 * @license MIT
 * Copyright (c) 2024 Tea Association
 */
import { config } from './config.js';
import { Command } from 'commander';
import { ingest } from './ingest.js';

const program = new Command();

program
  .name('gitlog-ingest')
  .description('Ingest a Git repository into OrbitDB')
  .version('1.0.0')
  .argument('<source>', 'Local path or URL to Git repository')
  .option('-n, --name <name>', 'Name of the OrbitDB database')
  .action(async (source, options) => {
    try {
      if (!config.ipfs.multiaddr || config.ipfs.multiaddr.includes('YOUR_PEER_ID')) {
        const readline = await import('readline');
        const rl = readline.createInterface({
          input: process.stdin,
          output: process.stdout
        });

        const answer = await new Promise<string>(resolve => {
          rl.question('Enter IPFS Multiaddr (leave empty for default local): ', resolve);
        });

        rl.close();

        if (answer.trim()) {
          config.ipfs.multiaddr = answer.trim();
        }
      }

      await ingest(source, options.name);
    } catch (error) {
      console.error('Error during ingestion:', error);
      process.exit(1);
    }
  });

program.parse();
