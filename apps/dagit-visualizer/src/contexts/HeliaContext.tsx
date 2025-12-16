import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { createHelia } from 'helia';
import type { Helia } from '@helia/interface';
import { createLibp2p } from 'libp2p';
import { noise } from '@chainsafe/libp2p-noise';
import { yamux } from '@chainsafe/libp2p-yamux';
import { webSockets } from '@libp2p/websockets';
import { circuitRelayTransport } from '@libp2p/circuit-relay-v2';
import { identify } from '@libp2p/identify';
import { gossipsub } from '@chainsafe/libp2p-gossipsub';
import { LevelBlockstore } from 'blockstore-level';
import { webTransport } from '@libp2p/webtransport';
import { webRTC } from '@libp2p/webrtc';
import { httpGatewayRouting } from '@helia/routers';

interface HeliaContextType {
  helia: Helia | null;
  error: Error | null;
  isLoading: boolean;
}

const HeliaContext = createContext<HeliaContextType>({
  helia: null,
  error: null,
  isLoading: true,
});

export const useHelia = () => useContext(HeliaContext);

let heliaInstance: Helia | null = null;
let heliaPromise: Promise<Helia> | null = null;

const startHeliaSingleton = async (): Promise<Helia> => {
  if (heliaInstance) return heliaInstance;
  if (heliaPromise) return heliaPromise;

  heliaPromise = (async () => {
    try {

      const blockstore = new LevelBlockstore('helia-blocks');

      const libp2p = await createLibp2p({
        addresses: {
          listen: ['/webrtc', '/p2p-circuit']
        },
        transports: [
          webTransport(),
          webRTC(),
          webSockets(),
          circuitRelayTransport(),
        ],
        connectionEncrypters: [noise()],
        streamMuxers: [yamux()],
        connectionGater: {
          denyDialMultiaddr: () => false,
          denyInboundConnection: () => false,
          denyOutboundConnection: () => false
        },
        services: {
          identify: identify(),
          pubsub: gossipsub({ allowPublishToZeroTopicPeers: true }) as any
        }
      });

      const instance = await createHelia({
        libp2p: libp2p as any,
        blockstore: blockstore as any,
        routers: [
          httpGatewayRouting({ gateways: ['http://localhost:5001'] }),
        ]
      });

      console.log("Helia started:", instance.libp2p.peerId.toString());
      heliaInstance = instance;
      return instance;
    } catch (error) {
      console.error("Failed to start Helia:", error);
      heliaPromise = null; // Allow retrying if it failed
      throw error;
    }
  })();

  return heliaPromise;
};

export function HeliaProvider({ children }: { children: ReactNode }) {
  const [helia, setHelia] = useState<Helia | null>(heliaInstance);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(!heliaInstance);

  useEffect(() => {
    let mounted = true;

    async function init() {
      if (heliaInstance) {
        if (mounted) {
          setHelia(heliaInstance);
          setIsLoading(false);
        }
        return;
      }

      try {
        const instance = await startHeliaSingleton();
        if (mounted) {
          setHelia(instance);
          setIsLoading(false);
        }
      } catch (err: any) {
        if (mounted) {
          setError(err);
          setIsLoading(false);
        }
      }
    }

    init();

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <HeliaContext.Provider value={{ helia, error, isLoading }}>
      {children}
    </HeliaContext.Provider>
  );
}
