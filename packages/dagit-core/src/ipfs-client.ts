/**
 * @license MIT
 * Copyright (c) 2024 Tea Association
 */
import { type Helia } from 'helia';
import { unixfs, type UnixFS } from '@helia/unixfs';
import { create as createKubo, type KuboRPCClient } from 'kubo-rpc-client';
import { multiaddr as parseMultiaddr, type Multiaddr } from '@multiformats/multiaddr';
import { CID } from 'multiformats/cid';

export const IPFSClientType = {
  Helia: 'helia',
  Kubo: 'kubo'
} as const;

export type IPFSClientType = typeof IPFSClientType[keyof typeof IPFSClientType];

export abstract class IPFSClient {
  abstract add(content: Uint8Array): Promise<string>;
  abstract cat(cid: string): AsyncIterable<Uint8Array>;
  abstract stop(): Promise<void>;
  abstract id(): Promise<string>;
  abstract getMultiaddrs(): Promise<string[]>;
  abstract pin(cid: string): Promise<void>;

  // Abstract method that specific implementations must define to handle the actual connection
  protected abstract connect(addrs: Multiaddr[]): Promise<void>;

  async dial(peer: IPFSClient | string | Multiaddr[]): Promise<void> {
    let addrs: Multiaddr[] = [];

    if (typeof peer === 'string') {
      addrs = [parseMultiaddr(peer)];
    } else if (Array.isArray(peer)) {
      addrs = peer; // Assuming array of Multiaddr
    } else if (peer instanceof IPFSClient) {
      // Since it's an instance of this abstract class or subclass
      const addrStrings = await peer.getMultiaddrs();
      if (addrStrings.length === 0) {
        throw new Error('Peer has no addresses to dial');
      }
      addrs = addrStrings.map(a => parseMultiaddr(a));
    } else if (typeof peer === 'object' && 'getMultiaddrs' in peer) {
      // Fallback for duck typing if needed, though 'peer instanceof IPFSClient' covers our subclasses
      const p = peer as IPFSClient;
      const addrStrings = await p.getMultiaddrs();
      if (addrStrings.length === 0) {
        throw new Error('Peer has no addresses to dial');
      }
      addrs = addrStrings.map(a => parseMultiaddr(a));
    }

    if (addrs.length === 0) {
      // Should have hit one of the cases above or error if empty array passed potentially?
      // If empty specific array passed, we might just pass it down to connect or return.
    }

    await this.connect(addrs);
  }
}

export class HeliaClient extends IPFSClient {
  private fs: UnixFS;

  helia: Helia;

  constructor(helia: Helia) {
    super();
    this.helia = helia;
    this.fs = unixfs(helia);
  }

  async add(content: Uint8Array): Promise<string> {
    const cid = await this.fs.addBytes(content);
    return cid.toString();
  }

  async *cat(cid: string): AsyncIterable<Uint8Array> {
    // Parse the CID string to a CID object
    const parsedCid = CID.parse(cid);

    for await (const chunk of this.fs.cat(parsedCid)) {
      yield chunk;
    }
  }

  async stop(): Promise<void> {
    await this.helia.stop();
  }

  async id(): Promise<string> {
    return this.helia.libp2p.peerId.toString();
  }

  async getMultiaddrs(): Promise<string[]> {
    return this.helia.libp2p.getMultiaddrs().map(ma => ma.toString());
  }

  async pin(cid: string): Promise<void> {
    // Helia pins implicitly by adding, but explicit pinning isn't standard in basic usage without extra config.
    // We treat this as a no-op or just log for now.
    console.log(`HeliaClient: Requested pin for ${cid} (no-op/implicit)`);
  }

  protected async connect(addrs: Multiaddr[]): Promise<void> {
    await this.helia.libp2p.dial(addrs);
  }
}

export class KuboClient extends IPFSClient {
  private kubo: KuboRPCClient;

  constructor(url: string = 'http://127.0.0.1:5001') {
    super();
    this.kubo = createKubo({ url });
  }

  async add(content: Uint8Array): Promise<string> {
    const result = await this.kubo.add(content);
    return result.cid.toString();
  }

  async *cat(cid: string): AsyncIterable<Uint8Array> {
    // Kubo return AsyncIterable<Uint8Array> from cat
    for await (const chunk of this.kubo.cat(cid)) {
      yield chunk;
    }
  }

  async stop(): Promise<void> {
    // Kubo client doesn't really have a stop method for the node, just the client.
    // We can leave it empty or maybe stop the embedded node if we controlled it (we don't here).
  }

  async id(): Promise<string> {
    const id = await this.kubo.id();
    return id.id.toString();
  }

  async getMultiaddrs(): Promise<string[]> {
    const id = await this.kubo.id();
    return id.addresses.map(ma => ma.toString());
  }

  async pin(cid: string): Promise<void> {
    const parsedCid = CID.parse(cid);
    await this.kubo.pin.add(parsedCid);
  }

  protected async connect(addrs: Multiaddr[]): Promise<void> {
    // connect takes one multiaddr usually, or we iterate
    for (const ma of addrs) {
      try {
        await this.kubo.swarm.connect(ma);
        return; // Return on first success
      } catch (e) {
        // continue
      }
    }
    if (addrs.length > 0) {
      // If we tried all and failed, throw last error or generic
      throw new Error('Failed to dial any address');
    }
  }
}
