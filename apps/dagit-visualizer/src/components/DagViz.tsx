import { useMemo } from 'react';
import { NetworkCanvas } from '@nivo/network';
import { VIZ_CONFIG } from "../config";
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

// Pleasant, colorful palette
const NODE_COLORS = [
  '#ef4444', // red-500
  '#f97316', // orange-500
  '#eab308', // yellow-500
  '#22c55e', // green-500
  '#06b6d4', // cyan-500
  '#3b82f6', // blue-500
  '#a855f7', // purple-500
  '#ec4899', // pink-500
];

function getColorForHash(hash: string) {
  let sum = 0;
  for (let i = 0; i < hash.length; i++) {
    sum += hash.charCodeAt(i);
  }
  return NODE_COLORS[sum % NODE_COLORS.length];
}

interface CommitNode {
  id: string; // hash
  parentIds: string[];
  message: string;
  author: string;
  date: string;
}

interface DagVizProps {
  commits: CommitNode[];
  theme: 'dark' | 'light' | 'system';
}

export function DagViz({ commits, theme }: DagVizProps) {
  const { nodes, links } = useMemo(() => {
    // ... existing memo logic ...
    if (commits.length === 0) return { nodes: [], links: [] };

    // Format for Nivo Network
    const nodes = commits.map(c => ({
      id: c.id,
      radius: 20,
      depth: 1,
      color: getColorForHash(c.id),
      data: { ...c, isRoot: c.parentIds.length === 0 }
    }));

    const links = [];
    const nodeIds = new Set(commits.map(c => c.id));

    for (const commit of commits) {
      for (const parentId of commit.parentIds) {
        if (nodeIds.has(parentId)) {
          links.push({
            source: commit.id,
            target: parentId,
            distance: 5
          });
        }
      }
    }

    return { nodes, links };
  }, [commits]);

  const rootId = useMemo(() => {
    return commits.find(c => c.parentIds.length === 0)?.id;
  }, [commits]);

  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  const nivoTheme = {
    labels: {
      text: {
        fill: isDark ? '#e2e8f0' : '#334155', // slate-200 : slate-700
        fontSize: 12,
        fontWeight: 700,
      }
    },
    tooltip: {
      container: {
        background: isDark ? '#1e293b' : '#ffffff', // slate-800 : white
        color: isDark ? '#f8fafc' : '#334155',      // slate-50 : slate-700
        fontSize: 14,
        borderRadius: '6px',
        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
        border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`
      }
    }
  };

  if (commits.length === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center text-muted-foreground">
        No commits to display
      </div>
    );
  }

  const initialY = (window.innerHeight - VIZ_CONFIG.CANVAS_SIZE) / 2;

  return (
    <div className="w-full h-full border rounded-lg overflow-hidden bg-background relative">
      <TransformWrapper
        initialScale={1}
        minScale={0.1}
        maxScale={4}
        initialPositionX={0}
        initialPositionY={initialY}
        limitToBounds={false}
        onInit={(ref) => ref.centerView()}
      >
        {({ zoomIn, zoomOut, centerView }) => (
          <>
            <div className="absolute top-4 left-4 z-10 flex flex-col gap-2 bg-background/80 p-2 rounded shadow-sm backdrop-blur-sm border">
              <button onClick={() => zoomIn()} className="p-1 hover:bg-muted rounded text-foreground" title="Zoom In">
                <ZoomIn size={20} />
              </button>
              <button onClick={() => zoomOut()} className="p-1 hover:bg-muted rounded text-foreground" title="Zoom Out">
                <ZoomOut size={20} />
              </button>
              <button onClick={() => centerView()} className="p-1 hover:bg-muted rounded text-foreground" title="Center">
                <RotateCcw size={20} />
              </button>
            </div>
            <TransformComponent wrapperClass="!w-full !h-full" contentClass="!w-full !h-full">
              <div style={{ width: `${VIZ_CONFIG.CANVAS_SIZE}px`, height: `${VIZ_CONFIG.CANVAS_SIZE}px` }}>
                <NetworkCanvas
                  width={VIZ_CONFIG.CANVAS_SIZE}
                  height={VIZ_CONFIG.CANVAS_SIZE}
                  data={{ nodes, links }}
                  margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
                  linkDistance={0}
                  centeringStrength={0.5}
                  repulsivity={1}
                  nodeSize={(n: any) => n.radius}
                  activeNodeSize={(n: any) => 1.5 * n.radius}
                  nodeColor={(n: any) => n.color}
                  nodeBorderColor={(n: any) => {
                    if (n.data.isRoot) return '#eab308'; // Yellow-500 for root
                    return {
                      from: 'color',
                      modifiers: [
                        ['darker', 0.8]
                      ]
                    } as any;
                  }}
                  nodeBorderWidth={(n: any) => n.data.isRoot ? 4 : 2}
                  layers={['links', 'nodes', 'annotations']}
                  annotations={rootId ? [{
                    type: 'circle',
                    match: { id: rootId },
                    note: 'Initial Commit',
                    noteX: 50,
                    noteY: 50,
                    offset: 5,
                    noteTextOffset: 5
                  }] : []}
                  // @ts-ignore
                  nodeLabel={(n: any) => n.id.substring(0, 7)}
                  linkThickness={2}
                  linkBlendMode={isDark ? "screen" : "multiply"}
                  linkColor={(link: any) => link.target.color}
                  motionConfig="wobbly"
                  theme={nivoTheme}
                  nodeTooltip={({ node }: any) => {
                    const data = node.data.data;
                    const message = data.message || 'No message';
                    const id = data.id || node.id || 'unknown';
                    const dateStr = data.date ? new Date(data.date).toLocaleDateString() : '';

                    return (
                      <div className="bg-popover text-popover-foreground p-2 rounded shadow border text-sm">
                        <div className="font-bold">{id.substring(0, 7)}</div>
                        <div>{message}</div>
                        <div className="text-muted-foreground">{dateStr}</div>
                      </div>
                    )
                  }}
                />
              </div>
            </TransformComponent>
          </>
        )}
      </TransformWrapper>
      <div className="absolute top-4 right-4 bg-background/80 p-2 rounded text-xs shadow-sm backdrop-blur-sm pointer-events-none border text-foreground z-10">
        {nodes.length} commits
      </div>
    </div>
  );
}
