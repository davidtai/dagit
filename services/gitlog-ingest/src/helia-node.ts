/**
 * @license MIT
 * Copyright (c) 2024 Tea Association
 */
import { createHelia, type Helia } from 'helia';
import { FsBlockstore } from 'blockstore-fs';
import { FsDatastore } from 'datastore-fs';
import * as path from 'path';
import { createLibp2p, type Libp2p } from 'libp2p';
import { identify } from '@libp2p/identify';
import { tcp } from '@libp2p/tcp';
import { webSockets } from '@libp2p/websockets';
import { noise } from '@chainsafe/libp2p-noise';
import { yamux } from '@chainsafe/libp2p-yamux';
import { gossipsub } from '@chainsafe/libp2p-gossipsub';
import { mdns } from '@libp2p/mdns';
import { circuitRelayTransport } from '@libp2p/circuit-relay-v2';

export interface HeliaNodeConfig {
  blockstorePath?: string;
  datastorePath?: string;
}

export async function createHeliaNode(config: HeliaNodeConfig): Promise<Helia> {
  const blockstore = new FsBlockstore(config.blockstorePath || './orbitdb-data/blocks');
  const datastore = new FsDatastore(config.datastorePath || './orbitdb-data/data');

  console.log("Creating Helia", config)

  const libp2p: Libp2p = await createLibp2p({
    addresses: {
      listen: ['/ip4/0.0.0.0/tcp/0', '/ip4/0.0.0.0/tcp/0/ws']
    },
    transports: [
      tcp(),
      webSockets(),
      circuitRelayTransport()
    ],
    connectionEncrypters: [noise()],
    streamMuxers: [yamux()],
    connectionGater: {
      denyDialMultiaddr: () => false,
      denyInboundConnection: () => false,
      denyOutboundConnection: () => false
    },
    peerDiscovery: [
      mdns()
    ],
    services: {
      identify: identify(),
      pubsub: gossipsub({ allowPublishToZeroTopicPeers: true })
    }
  });

  const helia = await createHelia({
    blockstore,
    datastore,
    libp2p: libp2p as any,
  });

  return helia;
}
