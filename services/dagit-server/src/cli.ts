#!/usr/bin/env -S npx tsx
/**
 * @license MIT
 * Copyright (c) 2024 Tea Association
 */
import { Command } from 'commander';
import { spawn } from 'child_process';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const API_URL = process.env.DAGIT_API_URL || 'http://localhost:8337';

const program = new Command();

program
  .name('dagit')
  .description('DAGit - Git DAG visualization with IPFS/OrbitDB')
  .version('1.0.0');

// dagit daemon
program
  .command('daemon')
  .description('Start the DAGit daemon')
  .option('-t, --tcp <port>', 'TCP port to listen on', '4337')
  .option('-w, --ws <port>', 'WebSocket port to listen on', '4338')
  .action(async (options) => {
    const servePath = path.join(__dirname, 'serve.ts');

    // Set env vars for ports
    const env = { ...process.env };
    if (options.tcp) env.DAGIT_TCP_PORT = options.tcp;
    if (options.ws) env.DAGIT_WS_PORT = options.ws;

    const child = spawn('npx', ['tsx', servePath], {
      stdio: 'inherit',
      env
    });
    child.on('exit', (code) => process.exit(code || 0));
  });

// dagit ingest <source>
program
  .command('ingest <source>')
  .description('Ingest a Git repository into DAGit')
  .option('-n, --name <name>', 'Custom name for the database')
  .action(async (source, options) => {
    try {
      const res = await fetch(`${API_URL}/ingest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source, name: options.name })
      });
      const data = await res.json();
      if (res.ok) {
        console.log('✓ Ingestion complete!');
        console.log(`Repository: ${data.repoName}`);
        console.log('Database Chunks:');
        data.databases.forEach((db: { name: string, address: string }) => {
          console.log(`  ${db.name} (${db.address})`);
        });
      } else {
        console.error('✗ Error:', data.error);
        process.exit(1);
      }
    } catch (err: any) {
      console.error('✗ Failed to connect to daemon. Is it running?');
      console.error('  Start with: dagit daemon');
      process.exit(1);
    }
  });

// dagit address
program
  .command('address')
  .description('Show the daemon PeerID and listening addresses')
  .action(async () => {
    try {
      const res = await fetch(`${API_URL}/info`);
      const data = await res.json();
      if (res.ok) {
        console.log(`PeerID: ${data.peerId}`);
        console.log('Addresses:');
        data.multiaddrs.forEach((addr: string) => console.log(`  ${addr}`));
      } else {
        console.error('✗ Error:', data.error);
        process.exit(1);
      }
    } catch (err: any) {
      console.error('✗ Failed to connect to daemon. Is it running?');
      console.error('  Start with: dagit daemon');
      process.exit(1);
    }
  });

// dagit peers
program
  .command('peers')
  .description('List connected peers')
  .action(async () => {
    try {
      const res = await fetch(`${API_URL}/peers`);
      const data = await res.json();
      if (res.ok) {
        console.log(`Connected Peers (${data.peers.length}):`);
        data.peers.forEach((peer: string) => console.log(`  ${peer}`));
      } else {
        console.error('✗ Error:', data.error);
        process.exit(1);
      }
    } catch (err: any) {
      console.error('✗ Failed to connect to daemon. Is it running?');
      console.error('  Start with: dagit daemon');
      process.exit(1);
    }
  });

// dagit db [name]
program
  .command('db [name]')
  .description('List databases or show database details')
  .action(async (name) => {
    try {
      if (name) {
        // Show specific database (chunk)
        const res = await fetch(`${API_URL}/db/${encodeURIComponent(name)}`);
        const data = await res.json();
        if (res.ok) {
          console.log(`Database Chunk: ${data.name}`);
          console.log(`Address: ${data.address}`);
          console.log(`Entries: ${data.entries.length}`);
          console.log('');
          for (const entry of data.entries.slice(0, 10)) {
            console.log(`  ${entry.value.hash?.slice(0, 7) || entry.key} - ${entry.value.message || JSON.stringify(entry.value)}`);
          }
          if (data.entries.length > 10) {
            console.log(`  ... and ${data.entries.length - 10} more entries`);
          }
        } else {
          console.error('✗ Error:', data.error);
          process.exit(1);
        }
      } else {
        // List all repositories
        const res = await fetch(`${API_URL}/`);
        const data = await res.json();
        if (res.ok) {
          console.log('Repositories:');
          for (const repo of data.repositories) {
            console.log(`  ${repo.name}`);
            if (repo.databases && repo.databases.length > 0) {
              for (const chunk of repo.databases) {
                console.log(`    - ${chunk.name} (${chunk.address})`);
              }
            } else {
              console.log('    (no chunks)');
            }
          }
          if (data.repositories.length === 0) {
            console.log('  (none)');
          }
        } else {
          console.error('✗ Error:', data.error);
          process.exit(1);
        }
      }
    } catch (err: any) {
      console.error('✗ Failed to connect to daemon. Is it running?');
      console.error('  Start with: dagit daemon');
      process.exit(1);
    }
  });

program.parse();
