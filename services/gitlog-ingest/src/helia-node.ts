import { createHelia, type Helia } from 'helia';
import { FsBlockstore } from 'blockstore-fs';
import { FsDatastore } from 'datastore-fs';
import { createLibp2p, type Libp2p } from 'libp2p';
import { identify } from '@libp2p/identify';
import { tcp } from '@libp2p/tcp';
import { webSockets } from '@libp2p/websockets';
import { webTransport } from '@libp2p/webtransport';
import { generateKeyPair, privateKeyFromProtobuf, privateKeyToProtobuf } from '@libp2p/crypto/keys';
import { MONOREPO_ROOT } from 'dagit-config';
import * as fs from 'fs';
import * as path from 'path';
import { noise } from '@chainsafe/libp2p-noise';
import { yamux } from '@chainsafe/libp2p-yamux';
import { gossipsub } from '@chainsafe/libp2p-gossipsub';
import { mdns } from '@libp2p/mdns';
import { circuitRelayTransport } from '@libp2p/circuit-relay-v2';
//import { bitswap } from '@helia/block-brokers';

export interface HeliaNodeConfig {
  blockstorePath?: string;
  datastorePath?: string;
  tcpPort?: number;
  wsPort?: number;
  privateKey?: any; // Allow passing existing key
}

export async function createHeliaNode(nodeConfig: HeliaNodeConfig): Promise<Helia> {
  const blockstore = new FsBlockstore(nodeConfig.blockstorePath || './orbitdb-data/blocks');
  const datastore = new FsDatastore(nodeConfig.datastorePath || './orbitdb-data/data');

  // Use configured ports or 0 for random
  const tcpPort = nodeConfig.tcpPort !== undefined ? nodeConfig.tcpPort : 0;
  const wsPort = nodeConfig.wsPort !== undefined ? nodeConfig.wsPort : 0;

  // Load or generate swarm key
  let privateKey = nodeConfig.privateKey;
  const keyPath = path.join(MONOREPO_ROOT, '.dagit', 'swarm.key');

  if (!privateKey) {
    try {
      if (fs.existsSync(keyPath)) {
        console.log(`Loading swarm key from ${keyPath}`);
        const keyData = fs.readFileSync(keyPath);
        privateKey = await privateKeyFromProtobuf(new Uint8Array(keyData));
      } else {
        console.log(`Generating new swarm key at ${keyPath}`);
        privateKey = await generateKeyPair('Ed25519');
        fs.mkdirSync(path.dirname(keyPath), { recursive: true });
        fs.writeFileSync(keyPath, privateKeyToProtobuf(privateKey));
      }
    } catch (err) {
      console.error('Failed to load/generate swarm key:', err);
      // Fallback to ephemeral key if file access fails
    }
  }

  console.log("Creating Helia", nodeConfig)

  const libp2p: Libp2p = await createLibp2p({
    privateKey,
    addresses: {
      listen: [`/ip4/0.0.0.0/tcp/${tcpPort}`, `/ip4/0.0.0.0/tcp/${wsPort}/ws`]
    },
    transports: [
      tcp(),
      webSockets(),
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
    //    blockBrokers: [bitswap() as any],
    blockstore,
    datastore,
    libp2p: libp2p as any,
  });

  return helia;
}
