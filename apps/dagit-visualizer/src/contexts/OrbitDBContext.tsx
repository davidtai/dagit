import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { type OrbitDB } from '@orbitdb/core';
import { useHelia } from './HeliaContext';
import { createOrbitDBContext } from 'dagit-core';
import { multiaddr } from '@multiformats/multiaddr';

interface OrbitDBContextType {
  orbitdb: OrbitDB | null;
  error: Error | null;
  isLoading: boolean;
}

const OrbitDBContext = createContext<OrbitDBContextType>({
  orbitdb: null,
  error: null,
  isLoading: true,
});

export const useOrbitDB = () => useContext(OrbitDBContext);

export function OrbitDBProvider({ children }: { children: ReactNode }) {
  const { helia } = useHelia();
  const [orbitdb, setOrbitdb] = useState<OrbitDB | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!helia) {
      return;
    }

    async function startOrbitDB() {
      if (!helia) return;
      try {
        console.log("Starting OrbitDB...");

        // Pass helia and optional config. 
        const serverMultiaddr = import.meta.env.DAGIT_MULTIADDR || "/ip4/127.0.0.1/tcp/4338/ws/p2p/12D3KooWE19VoHGuoSSeWfnwCYuxynHjrGQQxrBoPmUw7d3eCpBm";

        const ctx = await createOrbitDBContext(helia as any, {
          peersToDial: serverMultiaddr ? [serverMultiaddr] : []
        });

        try {
          console.log("Dialing peer...", serverMultiaddr);
          await ctx.ipfs.libp2p.dial(multiaddr(serverMultiaddr));
          console.log("Successfully connected to peer.", serverMultiaddr);
        } catch (err: any) {
          console.error("Failed to dial peer:", err);
        }

        setOrbitdb(ctx.orbitdb);
      } catch (err: any) {
        console.error("Failed to start OrbitDB:", err);
        setError(err);
      } finally {
        setIsLoading(false);
      }
    }

    startOrbitDB();

    return () => {
      // In React strict mode or HMR, avoid stopping OrbitDB immediately as it might cut off connections
      // or we need to carefully manage lifecycle. 
      // For now, let's assume we don't aggressively stop it to avoid "closed" errors during dev reloads,
      // or we do stop it if the component unmounts for real.
      if (orbitdb) {
        orbitdb.stop();
      }
    }
  }, [helia]);

  return (
    <OrbitDBContext.Provider value={{ orbitdb, error, isLoading }}>
      {children}
    </OrbitDBContext.Provider>
  );
}
