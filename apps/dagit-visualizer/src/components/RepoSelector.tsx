import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8337';

interface DatabaseChunk {
  name: string;
  address: string;
}

interface Repository {
  name: string;
  databases: DatabaseChunk[];
}

interface RepoSelectorProps {
  onSelect: (repo: Repository) => void;
  selectedRepo?: Repository | null;
  selectedAddress?: string | null;
}

export function RepoSelector({ onSelect, selectedRepo, selectedAddress }: RepoSelectorProps) {
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [loading, setLoading] = useState(true);

  console.log(API_URL)

  useEffect(() => {
    fetch(`${API_URL}/`)
      .then(res => res.json())
      .then(data => {
        console.log("FETCHING REPOSITORIES", data)
        setRepositories(data.repositories || []);
        setLoading(false);
      })
      .catch(err => {
        console.error("Failed to fetch repositories", err);
        setLoading(false);
      });
  }, []);

  // Hydrate selection from address if selectedRepo is missing
  // This is tricky now because address belongs to a chunk, not the repo directly.
  // But we usually open via Repo Name now? 
  // If we reload, we might have an address stored in URL or context. 
  // We need to find which repo has that address.
  useEffect(() => {
    if (!loading && repositories.length > 0 && selectedAddress && !selectedRepo) {
      const match = repositories.find(r => r.databases.some(db => db.address === selectedAddress));
      if (match) {
        onSelect(match);
      }
    }
  }, [loading, repositories, selectedAddress, selectedRepo, onSelect]);

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium">Repository</label>
      <select
        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        value={selectedRepo?.name || ""}
        onChange={(e) => {
          const repo = repositories.find(r => r.name === e.target.value);
          if (repo) onSelect(repo);
        }}
        disabled={loading}
      >
        <option value="" disabled>Select a repository...</option>
        {repositories.map(repo => (
          <option key={repo.name} value={repo.name}>
            {repo.name} ({repo.databases.length} chunks)
          </option>
        ))}
      </select>
    </div>
  );
}
