import { useState } from 'react';
import { ChevronRight, ChevronDown, GitCommit } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface CommitCardProps {
  commit: {
    id: string;
    message: string;
    author: string;
    date: string;
  };
  index?: number;
  isLast?: boolean;
}

export function CommitCard({ commit, index = 0, isLast = false }: CommitCardProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className="relative"
    >
      {/* Vertical Line Segment */}
      <div
        className="absolute -left-6 top-0 w-[2px] bg-border"
        style={{
          height: isLast ? '20px' : 'calc(100% + 16px)'
        }}
      />

      {/* Horizontal connector line from parent vertical line */}
      <div className="absolute -left-6 top-5 w-6 h-px bg-border"></div>

      <div className="border rounded-md bg-card overflow-hidden">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="w-full flex items-center gap-2 p-3 hover:bg-muted/50 transition-colors text-left"
        >
          {isOpen ? (
            <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
          ) : (
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          )}
          <GitCommit className="h-4 w-4 text-muted-foreground shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm truncate">{commit.message}</p>
            <p className="text-xs text-muted-foreground truncate font-mono">
              {commit.id.slice(0, 7)}
            </p>
          </div>
        </button>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="px-3 pb-3 pt-0 text-sm border-t bg-muted/20">
                <div className="mt-2 space-y-1">
                  <div className="grid grid-cols-[60px_1fr] gap-2">
                    <span className="text-muted-foreground text-xs">Hash:</span>
                    <span className="font-mono text-xs truncate" title={commit.id}>{commit.id}</span>
                  </div>
                  <div className="grid grid-cols-[60px_1fr] gap-2">
                    <span className="text-muted-foreground text-xs">Author:</span>
                    <span className="truncate">{commit.author}</span>
                  </div>
                  <div className="grid grid-cols-[60px_1fr] gap-2">
                    <span className="text-muted-foreground text-xs">Date:</span>
                    <span className="truncate">{new Date(commit.date).toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
