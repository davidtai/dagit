/**
 * @license MIT
 * Copyright (c) 2024 Tea Association
 */
import { type Helia } from 'helia';
import { createOrbitDB, OrbitDB } from '@orbitdb/core';
import * as path from 'path';
import { multiaddr } from '@multiformats/multiaddr';
import { createHeliaNode } from './helia-node.js';
import { config } from './config.js';

import { KuboClient, IPFSClient } from './ipfs-client.js';

export interface OrbitDBContext {
  ipfs: Helia;
  orbitdb: OrbitDB;
  stop: () => Promise<void>;
  remotePinner?: IPFSClient;
}

export async function createOrbitDBContext(basePath: string = config.ipfs.basePath, multiaddrs: string[] = [], ipfsInstance?: Helia): Promise<OrbitDBContext> {
  let ipfs = ipfsInstance;

  if (!ipfs) {
    console.log("Creating IPFS instance", basePath)
    ipfs = await createHeliaNode({
      blockstorePath: path.join(basePath, 'blocks'),
      datastorePath: path.join(basePath, 'data')
    });
  }

  // Dial provided multiaddrs or default from config if not provided
  const peersToDial = multiaddrs.length > 0 ? multiaddrs : (config.ipfs.multiaddr ? [config.ipfs.multiaddr] : []);
  let remotePinner: IPFSClient | undefined;

  for (const addr of peersToDial) {
    if (addr && !addr.includes('YOUR_PEER_ID')) {
      try {
        const ma = multiaddr(addr);
        console.log(`Dialing peer: ${ma.toString()}...`);
        const connection = await ipfs.libp2p.dial(ma);
        console.log('Successfully connected to peer.', connection.remotePeer.toString());

        // Attempt to determine if we should treat this peer as a remote pinner (Kubo)
        // Heuristic: If it's an IPv4/IPv6 address, assume Kubo API is at port 5001 on the same IP.
        const options = ma.toOptions();
        if (options.family === 4 || options.family === 6) {
          const host = options.host;
          // Naive assumption: If we dial a node at IP X, and we want to pin there, check if its a Kubo node.
          // We'll just instantiate the client and let the caller try to pin. Callers should handle errors.
          // Only set the FIRST remote pinner we find.
          if (!remotePinner) {
            const apiUrl = `http://${host}:5001`;
            console.log(`Initializing remote pinner (Kubo) at ${apiUrl}`);
            remotePinner = new KuboClient(apiUrl);
          }
        }

      } catch (err) {
        // console.error(`Failed to dial peer ${addr}:`, err);
        // Clean logging for tests
        console.log(`Failed to dial peer ${addr}`);
      }
    }
  }

  const orbitdb = await createOrbitDB({ ipfs, directory: path.join(basePath, 'orbitdb') });

  console.log('OrbitDB initialized.');

  const stop = async () => {
    await orbitdb.stop();
    // Only stop IPFS if we created it
    if (!ipfsInstance) {
      await ipfs!.stop();
    }
  };

  return { ipfs, orbitdb, stop, remotePinner };
}
