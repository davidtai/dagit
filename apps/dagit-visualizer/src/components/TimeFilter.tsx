import { useState, useEffect, useCallback } from 'react';
import Slider from 'rc-slider';
import 'rc-slider/assets/index.css';
import { useTheme } from '../contexts/ThemeContext';

interface TimeFilterProps {
  minTime: number;
  maxTime: number;
  startTime: number;
  endTime: number;
  onChange: (start: number, end: number) => void;
}

export function TimeFilter({ minTime, maxTime, startTime, endTime, onChange }: TimeFilterProps) {
  const { theme } = useTheme();
  const [value, setValue] = useState<[number, number]>([startTime, endTime]);

  useEffect(() => {
    setValue([startTime, endTime]);
  }, [startTime, endTime]);

  const handleAfterChange = useCallback((val: number | number[]) => {
    if (Array.isArray(val)) {
      onChange(val[0], val[1]);
    }
  }, [onChange]);

  const handleChange = (val: number | number[]) => {
    if (Array.isArray(val)) {
      setValue([val[0], val[1]]);
    }
  };

  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  return (
    <div className="px-4 py-2 w-full flex items-center gap-4">
      <span className="text-xs text-muted-foreground whitespace-nowrap w-20 text-right">{formatDate(minTime)}</span>
      <div className="relative flex-1">
        <Slider
          range
          // @ts-ignore
          draggableTrack
          min={minTime}
          max={maxTime}
          value={value}
          onChange={handleChange}
          onChangeComplete={handleAfterChange}
          styles={{
            track: { backgroundColor: '#3b82f6', height: 6 },
            rail: { backgroundColor: isDark ? '#334155' : '#e2e8f0', height: 6 },
            handle: {
              // We'll override handle rendering completely, but keep basic accessible styles
              opacity: 0, // Hide default handle
              height: 0,
              width: 0,
              marginTop: 0,
            }
          }}
          handleRender={(node, props) => {
            return (
              <div
                onMouseEnter={() => { }}
                onMouseLeave={() => { }}
                // @ts-ignore
                key={props.index}
                className="relative"
                style={{
                  // @ts-ignore
                  ...node.props.style,
                  zIndex: 100, // Ensure handles are on top
                  width: 0,
                  height: 0,
                  top: '50%', // Force vertical center relative to track container
                  marginTop: 0, // Reset any margin overrides
                  transform: 'translate(-50%, -50%)', // Center perfectly on X and Y based on the 0x0 point
                  opacity: 1, // FORCE VISIBILITY
                  // Default rc-slider handle is centered on value.
                  // We want a tab.
                }}
              >
                {/* Visual Handle Tab */}
                <div
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-6 bg-background border border-primary/50 ring-2 ring-primary rounded-sm shadow-sm hover:scale-110 transition-transform cursor-grab active:cursor-grabbing flex items-center justify-center gap-0.5"
                >
                  <div className="w-px h-3 bg-muted-foreground/50" />
                  <div className="w-px h-3 bg-muted-foreground/50" />
                </div>

                {/* Actual Touch Target (invisible but present via opacity 0 prop) */}
                <div
                  // @ts-ignore
                  className={node.props.className}
                  // @ts-ignore
                  style={{ ...node.props.style, position: 'absolute', top: 0, left: 0, opacity: 0 }}
                  // @ts-ignore
                  {...node.props}
                />

                {/* Date Label Tooltip */}
                <div
                  className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 px-2 py-1 text-xs font-semibold rounded-md bg-popover text-popover-foreground shadow-md border animate-in fade-in slide-in-from-bottom-1 whitespace-nowrap pointer-events-none"
                >
                  {formatDate(props.value)}
                </div>
              </div>
            );
          }}
        />
      </div>
      <span className="text-xs text-muted-foreground whitespace-nowrap w-20">{formatDate(maxTime)}</span>
    </div>
  );
}
