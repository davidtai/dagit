import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { useOrbitDB } from './OrbitDBContext';
import { useUI } from './UIContext';
import { toast } from 'sonner';

interface DatabaseChunk {
  name: string;
  address: string;
}

interface Repository {
  name: string;
  databases: DatabaseChunk[];
}

interface RepoContextType {
  commits: any[];
  isLoading: boolean;
  selectedRepo: Repository | null;
  selectRepo: (repo: Repository | null) => void;
  refreshCommits: () => Promise<void>;
  error: Error | null;
}

const RepoContext = createContext<RepoContextType | undefined>(undefined);

export function useRepo() {
  const context = useContext(RepoContext);
  if (context === undefined) {
    throw new Error('useRepo must be used within a RepoProvider');
  }
  return context;
}

export function RepoProvider({ children }: { children: ReactNode }) {
  const { orbitdb } = useOrbitDB();
  const { setSelectedRepoAddress } = useUI(); // We sync back the address to UI context for persistence

  const [selectedRepo, setSelectedRepo] = useState<Repository | null>(null);
  const [commits, setCommits] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeDb, setActiveDb] = useState<any>(null);
  const [error, setError] = useState<Error | null>(null);

  // Sync selected address to UI context when repo changes
  useEffect(() => {
    if (selectedRepo && selectedRepo.databases.length > 0) {
      // Use the last chunk's address as the "current" address
      setSelectedRepoAddress(selectedRepo.databases[selectedRepo.databases.length - 1].address);
    } else {
      setSelectedRepoAddress(null);
    }
  }, [selectedRepo, setSelectedRepoAddress]);

  const fetchCommits = useCallback(async () => {
    if (!selectedRepo || !orbitdb) return;

    setIsLoading(true);
    setError(null);
    console.log("Fetching commits for repo:", selectedRepo.name);

    if (activeDb) {
      try {
        await activeDb.close();
      } catch (e) {
        console.error("Error closing active DB before refresh:", e);
      }
      setActiveDb(null);
    }

    const databases = selectedRepo.databases || [];

    if (databases.length === 0) {
      setCommits([]);
      setIsLoading(false);
      return;
    }

    try {
      const uniqueCommitsMap = new Map();
      let lastUpdateCount = 0;
      const BATCH_SIZE = 1000;

      // Iterate chunks in order (Oldest -> Newest)
      // This allows efficient appending without complex sorting/reversing
      for (let i = 0; i < databases.length; i++) {
        const dbInfo = databases[i];
        console.log(`Opening chunk ${dbInfo.name} (${dbInfo.address})...`);

        let currentDb: any = null;
        try {
          currentDb = await orbitdb.open(dbInfo.address);

          const isHead = i === databases.length - 1;
          if (isHead) {
            // This is HEAD. Keep it open.
            setActiveDb(currentDb);
          }

          // Use iterator for streaming
          // @ts-ignore - Iterator type might be missing in simplified types
          for await (const entry of currentDb.iterator()) {
            const commit = entry.value;
            if (!commit || !commit.hash || commit.hash === 'empty') continue;

            const c = {
              id: commit.hash,
              parentIds: commit.parent ? [commit.parent] : [],
              message: commit.message,
              author: commit.author,
              date: commit.date
            };

            if (!uniqueCommitsMap.has(c.id)) {
              uniqueCommitsMap.set(c.id, c);
            }

            // Batch Update
            if (uniqueCommitsMap.size - lastUpdateCount >= BATCH_SIZE) {
              const currentList = Array.from(uniqueCommitsMap.values());
              // Since we iterate oldest chunks first, and within chunks iterator usually gives oldest first (or newest?),
              // we might need a quick sort?
              // OrbitDB iterator usually traverses newest-first (log).
              // Log: [Entry N (New), ... Entry 1 (Old)].
              // So if we iterate iterator, we get Newest of that chunk first.
              // But we are iterating Oldest Chunk -> Newest Chunk.
              // So we get: [Chunk1 (New...Old), Chunk2 (New...Old)].
              // This is mixed order.
              // We MUST sort to guarantee 'commits' is valid for App.tsx (Oldest->Newest).
              // Sorting at 1k, 2k, 10k items is cheap enough in JS.
              currentList.sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());

              setCommits(currentList);
              lastUpdateCount = uniqueCommitsMap.size;

              // Yield to UI
              await new Promise(resolve => setTimeout(resolve, 0));
            }
          }

          // Close if not HEAD
          if (!isHead) {
            await currentDb.close();
          }

        } catch (err) {
          console.error(`Failed to load chunk ${dbInfo.name}`, err);
        }
      }

      // Final Update
      const finalCommits = Array.from(uniqueCommitsMap.values());
      const validIds = new Set(finalCommits.map((c: any) => c.id));

      const sanitizedCommits = finalCommits.map((c: any) => ({
        ...c,
        parentIds: c.parentIds.filter((pid: any) => validIds.has(pid))
      }));

      sanitizedCommits.sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());

      setCommits(sanitizedCommits);

    } catch (err: any) {
      console.error("Failed to load commits:", err);
      setError(err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedRepo, orbitdb, activeDb]);

  // Initial fetch when repo or orbitdb changes
  // Note: activeDb in dep array might cause loops if not careful? 
  // we only want to fetch when selectedRepo changes.
  useEffect(() => {
    // Only fetch if we have a repo and orbitdb
    if (selectedRepo && orbitdb) {
      fetchCommits();
    } else {
      setCommits([]);
      setActiveDb(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRepo, orbitdb]);

  const selectRepo = (repo: Repository | null) => {
    setSelectedRepo(repo);
    // Setting repo triggers the effect above
  };

  const refreshCommits = async () => {
    await fetchCommits();
  };

  // Event Listeners for Active DB
  useEffect(() => {
    if (!activeDb) return;

    const onReplicated = (address: string) => {
      console.log("Replication event!", address);
      toast.info(`Synced new data from peer`);
      // When new data comes in, we probably want to re-fetch to get the full updated list
      // Optimization: append if we know it's append-only? 
      // Safe bet: refresh. But refresh is expensive (re-opens everything).
      // Ideally, we just query the *active* DB since it's the head.
      // But for now, let's stick to full refresh to be safe, or just re-query activeDb?
      // Re-querying only activeDb won't get historical if they changed (unlikely).
      // But fetchCommits closes everything.
      // IF we are just getting updates on the HEAD, maybe we can optimized later.
      // For now, call refresh.
      // Wait, fetchCommits calls `.close()` on activeDb. calling it here might interrupt the listener?
      // No, because activeDb changes ref.
      refreshCommits();
    };

    const onWrite = (_address: string, _entry: any) => {
      console.log("Write event", _address);
      toast.success("New commit added locally");
      // Local write
      refreshCommits();
    };



    // 'replicated', 'write', 'peer', 'load', 'ready', 'closed'
    activeDb.events.on('replicated', onReplicated);
    activeDb.events.on('write', onWrite);
    // activeDb.events.on('update', onUpdate); // 'update' might not be standard event on all stores, 'replicated' covers sync.

    return () => {
      activeDb.events.off('replicated', onReplicated);
      activeDb.events.off('write', onWrite);
      // update

      // Cleanup: Close the DB if we change activeDb (which handles switch)
      // or unmount.
      activeDb.close().catch((err: any) => console.error("Failed to close DB", err));
    };
  }, [activeDb]);

  return (
    <RepoContext.Provider
      value={{
        commits,
        isLoading,
        selectedRepo,
        selectRepo,
        refreshCommits,
        error
      }}
    >
      {children}
    </RepoContext.Provider>
  );
}
