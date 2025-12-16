import { useState, useEffect } from 'react'
import { RefreshCw, PanelRight, ChevronUp, Loader2, Pin } from 'lucide-react'



import { RepoSelector } from './components/RepoSelector'

import { TreeViz } from './components/TreeViz'
// import { ReagraphViz } from './components/ReagraphViz'
import { TimeFilter } from './components/TimeFilter'
import { CommitCard } from './components/CommitCard'
import { ThemeToggle } from './components/ThemeToggle'
import { useTheme } from './contexts/ThemeContext'
import { useUI } from './contexts/UIContext'
import { useRepo } from './contexts/RepoContext'
import { Toaster } from 'sonner'

function App() {
  const { theme } = useTheme();
  const {
    isSidebarOpen,
    setSidebarOpen,
    selectedRepoAddress,
    isTimeFilterPinned,
    setTimeFilterPinned,
  } = useUI();

  const {
    commits,
    selectedRepo,
    selectRepo,
    isLoading,
    refreshCommits
  } = useRepo();

  const [dateFilter, setDateFilter] = useState<{ start: Date | null; end: Date | null }>({ start: null, end: null });

  // State for min/max dates for the filter
  const [minDate, setMinDate] = useState<Date | null>(null);
  const [maxDate, setMaxDate] = useState<Date | null>(null);

  // handleRepoSelect proxies to context
  const handleRepoSelect = (repo: any) => {
    selectRepo(repo);
    // Address sync is handled in RepoContext -> UIContext
  };

  const [isFilterOpen, setFilterOpen] = useState(false);

  // Effect to compute min/max dates when commits change
  useEffect(() => {
    if (commits.length > 0) {
      const dates = commits.map(c => new Date(c.date).getTime());
      const min = Math.min(...dates);
      const max = Math.max(...dates);
      setMinDate(new Date(min));
      setMaxDate(new Date(max));

      // Only initialize filter if not set (first load)
      if (!dateFilter.start) {
        // Default to first 100 commits (oldest first)
        // commits is already sorted oldest first in fetchCommits
        const start = commits[0].date;
        const end = commits[Math.min(commits.length - 1, 99)].date;

        setDateFilter({ start: new Date(start), end: new Date(end) });
      }

    } else {
      // If commits are cleared (e.g. switching repo), reset everything
      // Wait, if we are loading async, commits might be empty briefly?
      // RepoContext sets commits to [] on selectRepo. So this is fine.
      // However, we need to be careful not to reset if we just haven't received the first batch yet?
      // RepoContext handles isLoading.

      // If length is 0, we can reset.
      setMinDate(null);
      setMaxDate(null);
      setDateFilter({ start: null, end: null });
    }
  }, [commits]);

  // Filter commits based on dateFilter
  const filteredCommits = commits.filter(commit => {
    const commitDate = new Date(commit.date);
    const isAfterStart = dateFilter.start ? commitDate >= dateFilter.start : true;
    const isBeforeEnd = dateFilter.end ? commitDate <= dateFilter.end : true;
    return isAfterStart && isBeforeEnd;
  });

  return (
    <div className="h-screen bg-background text-foreground flex flex-col">
      <Toaster position="bottom-right" theme={theme === 'dark' ? 'dark' : 'light'} />
      <header className="border-b px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-black dark:bg-white rounded-full flex items-center justify-center">
            <span className="text-white dark:text-black font-bold">D</span>
          </div>
          <h1 className="text-xl font-bold tracking-tight">DAGit</h1>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => setSidebarOpen(!isSidebarOpen)}
            className={`p-2 rounded-md transition-colors ${isSidebarOpen
              ? 'bg-primary text-primary-foreground hover:bg-primary/90'
              : 'hover:bg-muted text-foreground'
              }`}
            title="Toggle Sidebar"
          >
            <PanelRight className="h-5 w-5" />
          </button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <section className="flex-1 p-6 overflow-hidden flex flex-col relative">
          <h2 className="text-lg font-semibold mb-4">Visualization</h2>

          {/* <ReagraphViz commits={filteredCommits} /> */}
          <div className="relative flex-1 border rounded-lg overflow-hidden bg-card/50">
            {isLoading && (
              <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/50 backdrop-blur-sm">
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="w-10 h-10 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground font-medium">Loading visualization...</p>
                </div>
              </div>
            )}
            <TreeViz commits={filteredCommits} />
          </div>

          {/* Collapsible Time Filter Footer */}
          {minDate && maxDate && (
            <div
              className={`absolute bottom-0 left-0 right-0 bg-background/95 backdrop-blur border-t transition-transform duration-300 ease-in-out z-20 shadow-lg ${isFilterOpen || isTimeFilterPinned ? 'translate-y-0' : 'translate-y-full'}`}
              onMouseEnter={() => setFilterOpen(true)}
              onMouseLeave={() => !isTimeFilterPinned && setFilterOpen(false)}
            >
              {/* Rounded Tab */}
              <div
                className="absolute -top-6 left-1/2 -translate-x-1/2 h-6 w-24 bg-background/95 backdrop-blur border-t border-x rounded-t-lg flex items-center justify-center cursor-pointer hover:bg-muted/50 transition-colors z-30"
                onClick={() => setFilterOpen(!isFilterOpen)}
              >
                <ChevronUp className={`w-4 h-4 transition-transform duration-300 ${(isFilterOpen || isTimeFilterPinned) ? 'rotate-180' : ''}`} />
              </div>

              {/* Pin Toggle */}
              <button
                onClick={() => setTimeFilterPinned(!isTimeFilterPinned)}
                className={`absolute top-2 right-4 p-1 rounded-full transition-colors ${isTimeFilterPinned ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
                title={isTimeFilterPinned ? "Unpin Bottom Bar" : "Pin Bottom Bar"}
              >
                <Pin className="w-4 h-4" />
              </button>


              {/* Content */}
              <div className="w-full px-8 pb-6 pt-4">
                <TimeFilter
                  minTime={minDate.getTime()}
                  maxTime={maxDate.getTime()}
                  startTime={dateFilter.start ? dateFilter.start.getTime() : minDate.getTime()}
                  endTime={dateFilter.end ? dateFilter.end.getTime() : maxDate.getTime()}
                  onChange={(s, e) => setDateFilter({ start: new Date(s), end: new Date(e) })}
                />
              </div>
            </div>
          )}
        </section>

        <aside
          className={`border-l bg-muted/20 flex flex-col transition-all duration-300 ease-in-out ${isSidebarOpen ? 'w-80 opacity-100' : 'w-0 opacity-0 overflow-hidden'
            }`}
        >
          <div className="p-6 flex items-end gap-2 shrink-0">
            <div className="flex-1">
              <RepoSelector
                onSelect={handleRepoSelect}
                selectedRepo={selectedRepo}
                selectedAddress={selectedRepoAddress}
              />
            </div>
            <button
              onClick={() => refreshCommits()}
              disabled={!selectedRepoAddress || isLoading}
              className="h-10 w-10 bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 p-0"
              title="Refresh from OrbitDB"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {selectedRepoAddress && (
            <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
              {/* Root Details Node */}
              <div className="px-6 shrink-0 z-10 relative">
                <div className="p-4 border rounded-lg bg-card">
                  <h3 className="font-semibold mb-2">Details</h3>
                  <div className="text-sm text-muted-foreground space-y-1">
                    <p><span className="font-medium text-foreground">Name:</span> {selectedRepo?.name || 'Unknown'}</p>
                    <p className="truncate" title={selectedRepoAddress}><span className="font-medium text-foreground">Address:</span> {selectedRepoAddress}</p>
                    <p><span className="font-medium text-foreground">Commits:</span> {filteredCommits.length} / {commits.length}</p>
                  </div>
                </div>
              </div>

              {/* Commit Tree Explorer */}
              <div className="flex-1 overflow-y-auto px-6 pb-6 pt-4">
                <div className="ml-6 pl-6 space-y-4">
                  {isLoading ? (
                    // Skeleton Loader
                    Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="animate-pulse flex flex-col gap-2 p-3 border rounded-md bg-card/50">
                        <div className="h-4 bg-muted rounded w-3/4"></div>
                        <div className="h-3 bg-muted rounded w-1/2"></div>
                        <div className="flex gap-2 mt-1">
                          <div className="h-3 bg-muted rounded w-16"></div>
                          <div className="h-3 bg-muted rounded w-12"></div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <>
                      {filteredCommits.map((commit, i) => (
                        <CommitCard
                          key={commit.id}
                          commit={commit}
                          index={i}
                          isLast={i === filteredCommits.length - 1}
                        />
                      ))}
                      {filteredCommits.length === 0 && (
                        <div className="text-sm text-muted-foreground italic pl-2 relative">
                          <div className="absolute -left-8 top-3 w-6 h-px bg-border"></div>
                          No commits found
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </aside>
      </main>
    </div>
  )
}

export default App
