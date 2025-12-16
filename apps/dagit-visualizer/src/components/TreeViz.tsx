
import { useMemo, useEffect, useRef } from 'react';
import CytoscapeComponent from 'react-cytoscapejs';
import cytoscape from 'cytoscape';
// @ts-ignore
import cola from 'cytoscape-cola';
import { useTheme } from '../contexts/ThemeContext';

cytoscape.use(cola);
// cytoscape.use(klay);

interface CommitNode {
  id: string; // hash
  parentIds: string[];
  message: string;
  author: string;
  date: string;
}

interface TreeVizProps {
  commits: CommitNode[];
}

export function TreeViz({ commits }: TreeVizProps) {
  const { theme } = useTheme();
  const cyRef = useRef<cytoscape.Core | null>(null);

  const elements = useMemo(() => {
    const nodes = commits.map(c => ({
      data: {
        id: c.id,
        label: c.id.substring(0, 7),
        fullHash: c.id,
        message: c.message,
        author: c.author,
        date: c.date,
        isRoot: c.parentIds.length === 0
      }
    }));

    const edges: any[] = [];
    const nodeIds = new Set(commits.map(c => c.id));

    commits.forEach(c => {
      c.parentIds.forEach(pid => {
        if (nodeIds.has(pid)) {
          edges.push({
            data: {
              source: c.id, // Arrow points FROM child TO parent (commit -> parent)
              target: pid
            }
          });
        }
      });
    });

    return [...nodes, ...edges];
  }, [commits]);

  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  const stylesheet: any[] = [
    {
      selector: 'node',
      style: {
        'background-color': '#3b82f6', // blue-500
        'label': 'data(label)',
        'color': isDark ? '#f8fafc' : '#334155',
        'text-valign': 'center',
        'text-halign': 'center',
        'font-size': '12px',
        'width': '60px',
        'height': '60px',
        'text-outline-color': isDark ? '#0f172a' : '#ffffff',
        'text-outline-width': 2,
        'border-width': 2,
        'border-color': isDark ? '#1e293b' : '#e2e8f0'
      }
    },
    {
      selector: 'node[?isRoot]',
      style: {
        'background-color': '#eab308', // yellow-500
        'border-width': 4,
        'border-color': '#fff'
      }
    },
    {
      selector: 'edge',
      style: {
        'width': 2,
        'line-color': isDark ? '#475569' : '#cbd5e1',
        'target-arrow-color': isDark ? '#475569' : '#cbd5e1',
        'target-arrow-shape': 'triangle',
        'curve-style': 'bezier'
      }
    }
  ];

  const layout = {
    name: 'cola',
    animate: true,
    refresh: 1,
    maxSimulationTime: 4000,
    ungrabifyWhileSimulating: false,
    fit: true,
    padding: 30,
    randomize: true, // Use random node positions at beginning of layout

    // Cola physics
    nodeSpacing: (_node: any) => 30,
    edgeLength: 100,
    // gravity: 1,
    // infinite: true
  };

  useEffect(() => {
    if (cyRef.current) {
      // Force relayout when elements change
      cyRef.current.layout(layout).run();
      cyRef.current.fit();
    }
  }, [elements]);

  return (
    <div className="w-full h-full border rounded-lg overflow-hidden bg-background relative">
      <CytoscapeComponent
        elements={elements}
        layout={layout}
        stylesheet={stylesheet}
        className="w-full h-full"
        cy={(cy: cytoscape.Core) => { cyRef.current = cy; }}
        wheelSensitivity={0.2}
      />
      <div className="absolute top-4 right-4 bg-background/80 p-2 rounded text-xs shadow-sm backdrop-blur-sm pointer-events-none border text-foreground z-10">
        {commits.length} commits
      </div>
    </div>
  );
}
