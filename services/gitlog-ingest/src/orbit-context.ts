import { type Helia } from 'helia';
import { createOrbitDB, OrbitDB } from '@orbitdb/core';
import * as path from 'path';
import { multiaddr } from '@multiformats/multiaddr';
import { createHeliaNode } from './helia-node.js';
import { config } from './config.js';

export interface OrbitDBContext {
  ipfs: Helia;
  orbitdb: OrbitDB;
  stop: () => Promise<void>;
}

export async function createOrbitDBContext(basePath: string = config.ipfs.basePath, multiaddrs: string[] = [], ipfsInstance?: Helia): Promise<OrbitDBContext> {
  let ipfs = ipfsInstance;

  if (!ipfs) {
    ipfs = await createHeliaNode({
      blockstorePath: path.join(basePath, 'blocks'),
      datastorePath: path.join(basePath, 'data')
    });
  }

  // Dial provided multiaddrs or default from config if not provided
  const peersToDial = multiaddrs.length > 0 ? multiaddrs : (config.ipfs.multiaddr ? [config.ipfs.multiaddr] : []);

  for (const addr of peersToDial) {
    if (addr && !addr.includes('YOUR_PEER_ID')) {
      try {
        const ma = multiaddr(addr);
        console.log(`Dialing peer: ${ma.toString()}...`);
        const connection = await ipfs.libp2p.dial(ma);
        console.log('Successfully connected to peer.', connection.remotePeer.toString());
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

  return { ipfs, orbitdb, stop };
}

