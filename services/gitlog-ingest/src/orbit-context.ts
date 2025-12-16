/**
 * @license MIT
 * Copyright (c) 2024 Tea Association
 */
import { type Helia } from 'helia';
import * as path from 'path';
import { createHeliaNode } from './helia-node.js';
import { config } from './config.js';
import { createOrbitDBContext as createCoreContext, type OrbitDBContext } from 'dagit-core';

export { type OrbitDBContext };

export async function createOrbitDBContext(basePath: string = config.ipfs.basePath, multiaddrs: string[] = [], ipfsInstance?: Helia): Promise<OrbitDBContext> {
  let ipfs = ipfsInstance;

  if (!ipfs) {
    console.log("Creating IPFS instance", basePath)
    ipfs = await createHeliaNode({
      blockstorePath: path.join(basePath, 'blocks'),
      datastorePath: path.join(basePath, 'data'),
      tcpPort: config.server.tcpPort,
      wsPort: config.server.wsPort
    });
  }

  // Dial provided multiaddrs or default from config if not provided
  const peersToDial = multiaddrs.length > 0 ? multiaddrs : (config.ipfs.multiaddr ? [config.ipfs.multiaddr] : []);

  // Delegate to core
  // Note: core expects orbitDbDirectory, so we construct it here like before
  return createCoreContext(ipfs, {
    orbitDbDirectory: path.join(basePath, 'orbitdb'),
    peersToDial
  });
}
