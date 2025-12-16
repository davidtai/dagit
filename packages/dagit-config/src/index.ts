/**
 * @license MIT
 * Copyright (c) 2024 Tea Association
 */
import dotenv from 'dotenv';
import * as path from 'path';
import { fileURLToPath } from 'url';

export * from './universal.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve paths relative to monorepo root (3 levels up from packages/dagit-config/src/)
export const MONOREPO_ROOT = path.resolve(__dirname, '../../..');

dotenv.config({ path: path.join(MONOREPO_ROOT, '.env') });

export const config = {
  ipfs: {
    multiaddr: process.env.IPFS_MULTIADDR || '',
    basePath: process.env.IPFS_PATH
      ? path.resolve(MONOREPO_ROOT, process.env.IPFS_PATH)
      : path.join(MONOREPO_ROOT, 'orbitdb-data')
  },
  registry: {
    path: path.join(MONOREPO_ROOT, '.dagit', 'repos.json')
  },
  server: {
    // Libp2p listener ports - 4337/4338 unlikely to conflict
    tcpPort: parseInt(process.env.DAGIT_TCP_PORT || '4337', 10),
    wsPort: parseInt(process.env.DAGIT_WS_PORT || '4338', 10)
  },
  gitlog: {
    chunkSize: parseInt(process.env.DAGIT_CHUNK_SIZE || '1000000', 10)
  }
};
