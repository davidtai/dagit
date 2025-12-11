import { type Helia } from 'helia';
import { unixfs, type UnixFS } from '@helia/unixfs';
import { create as createKubo, type KuboRPCClient } from 'kubo-rpc-client';
import { multiaddr as parseMultiaddr, type Multiaddr } from '@multiformats/multiaddr';
import { CID } from 'multiformats/cid';

export interface IPFSClient {
  add(content: Uint8Array): Promise<string>;
  cat(cid: string): AsyncIterable<Uint8Array>;
  stop(): Promise<void>;
  id(): Promise<string>;
  getMultiaddrs(): Promise<string[]>;
  dial(peer: IPFSClient | string | Multiaddr[]): Promise<void>;
}

export class HeliaClient implements IPFSClient {
  private fs: UnixFS;

  constructor(public helia: Helia) {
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

  async dial(peer: IPFSClient | string | Multiaddr[]): Promise<void> {
    let addrs: Multiaddr[] = [];

    if (typeof peer === 'string') {
      addrs = [parseMultiaddr(peer)];
    } else if (Array.isArray(peer)) {
      addrs = peer; // Assuming array of Multiaddr
    } else if (typeof peer === 'object' && 'getMultiaddrs' in peer) {
      const addrStrings = await peer.getMultiaddrs();
      if (addrStrings.length === 0) {
        throw new Error('Peer has no addresses to dial');
      }
      addrs = addrStrings.map(a => parseMultiaddr(a));
    }

    await this.helia.libp2p.dial(addrs);
  }
}

export class KuboClient implements IPFSClient {
  private kubo: KuboRPCClient;

  constructor(url: string = 'http://127.0.0.1:5001') {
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

  async dial(peer: IPFSClient | string | Multiaddr[]): Promise<void> {
    let addrs: Multiaddr[] = [];
    if (typeof peer === 'string') {
      addrs = [parseMultiaddr(peer)];
    } else if (Array.isArray(peer)) {
      addrs = peer;
    } else if (typeof peer === 'object' && 'getMultiaddrs' in peer) {
      const addrStrings = await peer.getMultiaddrs();
      addrs = addrStrings.map(a => parseMultiaddr(a));
    }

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
