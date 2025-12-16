import { describe, it, expect, afterEach } from 'vitest';
import { type Helia } from 'helia';
import * as path from 'path';
import * as fs from 'fs';
import { multiaddr as parseMultiaddr } from '@multiformats/multiaddr';
import { createHeliaNode } from './helia-node.js';
import { IPFSClient, HeliaClient, KuboClient } from './ipfs-client.js';
import { config } from './config.js';

import { generateKeyPair } from '@libp2p/crypto/keys';

describe('Helia File Transfer', () => {
  // We will use IPFSClient interface for operations
  let client1: IPFSClient;
  let client2: IPFSClient;
  // Keep references to raw nodes if needed for peering/multiaddrs which aren't fully exposed on IPFSClient (yet)
  // or cast to specific types
  let node1: Helia;
  let node2: Helia;

  const testDir1 = './helia-test-1';
  const testDir2 = './helia-test-2';

  afterEach(async () => {
    if (client1) await client1.stop();
    if (client2) await client2.stop();
    // Clean up directories
    if (fs.existsSync(testDir1)) {
      fs.rmSync(testDir1, { recursive: true, force: true });
    }
    if (fs.existsSync(testDir2)) {
      fs.rmSync(testDir2, { recursive: true, force: true });
    }
  });

  it('should transfer a file from one node to another', async () => {
    // 1. Create two Helia nodes
    console.log('Creating Helia nodes...');
    const key1 = await generateKeyPair('Ed25519');
    const key2 = await generateKeyPair('Ed25519');

    node1 = await createHeliaNode({
      blockstorePath: path.join(testDir1, 'blocks'),
      datastorePath: path.join(testDir1, 'data'),
      tcpPort: 0,
      wsPort: 0,
      privateKey: key1
    });
    node2 = await createHeliaNode({
      blockstorePath: path.join(testDir2, 'blocks'),
      datastorePath: path.join(testDir2, 'data'),
      tcpPort: 0,
      wsPort: 0,
      privateKey: key2
    });

    client1 = new HeliaClient(node1);
    client2 = new HeliaClient(node2);

    const node1Id = await client1.id();
    const node2Id = await client2.id();
    console.log('Node 1 ID:', node1Id);
    console.log('Node 2 ID:', node2Id);

    // 2. Connect the nodes
    // Accessing libp2p directly for multiaddrs since dial takes multiaddrs
    const node1Addrs = node1.libp2p.getMultiaddrs();
    console.log('Node 1 addresses:', node1Addrs.map(a => a.toString()));

    if (node1Addrs.length === 0) {
      throw new Error('Node 1 has no addresses to dial');
    }

    console.log(`Dialing Node 1 from Node 2 using ${node1Addrs[0].toString()}...`);
    // client2.dial could wrap libp2p.dial, let's use the client method if we can, but it needs string or Multiaddr
    await client2.dial(node1Addrs);

    // Wait a bit for connection to stabilize and identify to run
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Verify connection
    const peers2 = node2.libp2p.getPeers();
    expect(peers2.map(p => p.toString())).toContain(node1Id);
    console.log('✅ Connection established');

    // 3. Add file to node 1
    const textContent = 'Hello, Helia! This is a test file content for transfer.';
    const fileContent = new TextEncoder().encode(textContent);

    console.log('Adding file to Node 1...');
    const cid = await client1.add(fileContent);
    console.log('File added with CID:', cid);

    // 4. Retrieve file from node 2
    console.log('Retrieving file from Node 2...');

    const retrievedChunks = [];
    for await (const chunk of client2.cat(cid)) {
      retrievedChunks.push(chunk);
    }

    const retrievedContent = new TextDecoder().decode(
      Uint8Array.from(retrievedChunks.flatMap(c => Array.from(c)))
    );
    console.log('Retrieved content:', retrievedContent);

    // 5. Verify content
    expect(retrievedContent).toBe(textContent);
    console.log('✅ Content matches!');

    // 6. Transfer file from Node 2 to Node 1 (Bi-directional check)
    console.log('--- Bi-directional Check: Transferring from Node 2 to Node 1 ---');
    const textContent2 = 'Hello back from Node 2! This is a reply.';
    const fileContent2 = new TextEncoder().encode(textContent2);

    console.log('Adding file to Node 2...');
    const cid2 = await client2.add(fileContent2);
    console.log('File added to Node 2 with CID:', cid2);

    console.log('Retrieving file from Node 1...');
    const retrievedChunks2 = [];
    for await (const chunk of client1.cat(cid2)) {
      retrievedChunks2.push(chunk);
    }

    const retrievedContent2 = new TextDecoder().decode(
      Uint8Array.from(retrievedChunks2.flatMap(c => Array.from(c)))
    );
    console.log('Retrieved content on Node 1:', retrievedContent2);

    expect(retrievedContent2).toBe(textContent2);
    console.log('✅ Bi-directional transfer successful!');
  });

  // Test for connecting Helia to a running Kubo daemon
  it('should connect Helia to a running Kubo daemon', async () => {
    const targetMultiaddrStr = config.ipfs.multiaddr;
    if (!targetMultiaddrStr || targetMultiaddrStr.includes('YOUR_PEER_ID')) {
      console.log('Skipping - IPFS_MULTIADDR not set');
      return;
    }

    // Attempt to dial first to check if daemon is running
    // Attempt to dial first to check if daemon is running
    const hostMatch = targetMultiaddrStr.match(/\/ip4\/([^/]+)/);
    const host = hostMatch ? hostMatch[1] : '127.0.0.1';

    // Quick check if reachable
    try {
      const { create } = await import('kubo-rpc-client');
      const tempKubo = create({ url: `http://${host}:5001` });
      await tempKubo.id({ timeout: 1000 });
    } catch (e) {
      console.log('Skipping - Daemon not reachable:', e.message);
      return;
    }

    // Create kubo client
    // reused host variable
    const kuboClient = new KuboClient(`http://${host}:5001`);

    // In this test we treat kubo as a client but we also need to check its swarm peers using specific methods
    // The wrapper exposes id(), add(), cat(), dial(), stop().
    // We need to access underlying kubo instance to check swarm peers or extend the interface.
    // For now, let's verify connectivity via Helia side mostly.

    // Create Helia node
    node1 = await createHeliaNode({ blockstorePath: path.join(testDir1, 'blocks'), datastorePath: path.join(testDir1, 'data') });
    client1 = new HeliaClient(node1);

    // Explicitly dial Kubo
    try {
      console.log(`Dialing peer: ${targetMultiaddrStr}...`);
      await client1.dial(targetMultiaddrStr);
      console.log('Successfully connected to peer.');
    } catch (err) {
      console.error('Failed to dial peer:', err);
    }

    // Verify Helia is connected
    const libp2p = node1.libp2p;
    const peers = libp2p.getPeers();
    console.log(`Helia connected to ${peers.length} peer(s)`);
    expect(peers.length).toBeGreaterThan(0);

    // Verify Helia peer ID is in Kubo's swarm (using raw kubo client for verification)
    const heliaPeerId = node1.libp2p.peerId.toString();
    console.log(`Helia peer ID: ${heliaPeerId}`);

    // We need to bypass wrapper to get swarm peers or add it to interface.
    // Since this is a specific test for Kubo connectivity, accessing private property or using create() again is fine.
    // Let's just re-create the raw client for verification part since KuboClient hides it.
    const { create } = await import('kubo-rpc-client'); // Dynamic import or just import at top
    const kuboRaw = create({ url: `http://${host}:5001` });

    const swarmPeers = await kuboRaw.swarm.peers();
    const kuboPeerIds = swarmPeers.map((p: any) => p.peer.toString());
    console.log(`Kubo swarm peers: ${kuboPeerIds.join(', ')}`);

    const heliaIsKuboPeer = kuboPeerIds.includes(heliaPeerId);
    console.log(`Helia in Kubo swarm: ${heliaIsKuboPeer ? '✅' : '❌'}`);
    expect(heliaIsKuboPeer).toBe(true);
  });
});
