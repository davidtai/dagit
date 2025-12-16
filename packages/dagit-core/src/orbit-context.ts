/**
 * @license MIT
 * Copyright (c) 2024 Tea Association
 */
import { type Helia } from 'helia';
import { createOrbitDB } from '@orbitdb/core';
import type { OrbitDB } from '@orbitdb/core';
import { multiaddr } from '@multiformats/multiaddr';
import { KuboClient, IPFSClient } from './ipfs-client.js';

export interface OrbitDBContext {
  ipfs: Helia;
  orbitdb: OrbitDB;
  stop: () => Promise<void>;
  remotePinner?: IPFSClient;
}

export interface OrbitDBOptions {
  orbitDbDirectory?: string;
  peersToDial?: string[];
}

export async function createOrbitDBContext(ipfs: Helia, options: OrbitDBOptions = {}): Promise<OrbitDBContext> {
  const peersToDial = options.peersToDial || [];
  let remotePinner: IPFSClient | undefined;
  const heartbeatIntervals: ReturnType<typeof setInterval>[] = [];

  console.log("Dialing peers:", peersToDial);
  for (const addr of peersToDial) {
    if (addr && !addr.includes('YOUR_PEER_ID')) {
      const checkAndDial = async () => {
        try {
          const ma = multiaddr(addr);

          // Check if we are already connected
          let isConnected = false;
          const peerIdString = ma.getPeerId();
          if (peerIdString) {
            const connections = ipfs.libp2p.getConnections();
            isConnected = connections.some(c => c.remotePeer.toString() === peerIdString);
          }

          if (!isConnected) {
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
          }

        } catch (err) {
          // console.error(`Failed to dial peer ${addr}:`, err);
          // Clean logging for tests
          console.log(`Failed to dial peer ${addr}`, err);
        }
      };

      // Initial dial
      await checkAndDial();
      // Check and redial every 10 seconds
      const interval = setInterval(checkAndDial, 3000);
      heartbeatIntervals.push(interval);
    }
  }

  const orbitdb = await createOrbitDB({ ipfs, directory: options.orbitDbDirectory });

  console.log('OrbitDB initialized.');

  const stop = async () => {
    heartbeatIntervals.forEach(clearInterval);
    await orbitdb.stop();
    // Use assumes caller manages Helia lifecycle if they passed it in, 
    // BUT typically this context manages the whole "orbitdb stack".
    // However, since Helia is passed in (swappable), the caller might want to keep it.
    // Current pattern in `gitlog-ingest` was: if we created it, we stop it. 
    // Since we ALWAYS pass it in here, the caller should probably stop it.
    // BUT to keep it simple for the user, we won't stop IPFS here, assuming the caller will do it 
    // or we can add a flag. 
    // FOR NOW: We do NOT stop IPFS here.
  };

  return { ipfs, orbitdb, stop, remotePinner };
}
