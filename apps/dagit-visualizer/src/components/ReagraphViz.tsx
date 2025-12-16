import { useMemo, useCallback, useRef } from 'react';
import { GraphCanvas, useSelection } from 'reagraph';
import type { GraphNode, GraphEdge, GraphCanvasRef } from 'reagraph';
import { useTheme } from '../contexts/ThemeContext';

interface CommitNode {
  id: string; // hash
  parentIds: string[];
  message: string;
  author: string;
  date: string;
}

interface ReagraphVizProps {
  commits: CommitNode[];
}

export function ReagraphViz({ commits }: ReagraphVizProps) {
  const { theme } = useTheme();
  const graphRef = useRef<GraphCanvasRef | null>(null);

  // Set of collapsed node IDs
  // const [collapsedNodes, setCollapsedNodes] = useState<Set<string>>(new Set());

  // Helper to color nodes based on hash
  const getColorForHash = (hash: string) => {
    const colors = [
      '#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899'
    ];
    let sum = 0;
    for (let i = 0; i < hash.length; i++) sum += hash.charCodeAt(i);
    return colors[sum % colors.length];
  };

  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  const { nodes, edges } = useMemo(() => {
    // 1. Build full graph first
    const allNodes: GraphNode[] = commits.map(c => ({
      id: c.id,
      label: c.id.substring(0, 7),
      fill: c.parentIds.length === 0 ? '#eab308' : getColorForHash(c.id), // Highlight root
      data: { ...c }
    }));

    const allEdges: GraphEdge[] = [];
    const nodeSet = new Set(commits.map(c => c.id));

    commits.forEach(c => {
      c.parentIds.forEach(pid => {
        if (nodeSet.has(pid)) {
          allEdges.push({
            id: `${c.id}-${pid}`,
            source: c.id, // Arrow from child to parent usually in Reagraph?
            // Reagraph is undirected by default unless arrows configured.
            // Let's assume standard flow.
            target: pid,
            label: ''
          });
        }
      });
    });

    // 2. Filter based on collapsed state
    // We start from roots (nodes with no parents or no *visible* parents? No, roots of the DAG)
    // Actually, in our CommitNode structure, roots are nodes with parentIds = [].
    // But we might be viewing a subset.
    // For collapsing logic: "If I click a node, toggle visibility of everything flow 'into' it (children)?"
    // Git DAG flow: Past (Parents) <- Future (Children/Commits)
    // Typically we want to hide older history or newer history?
    // "Collapsing" usually means hiding the subtree *beneath* a node.
    // In a tree view of git (Time flowing down), expanding a node shows its children (newer commits).
    // Wait, usually Git visualizations show Parents (Up/Left) <- Commit.
    // If we treat "Parent" as "Parent in Data Structure" (i.e. the commit that came before),
    // then "Children" are the commits that came AFTER (next in history).
    // Reagraph edges: source -> target.
    // Let's implement: Click a node -> Toggle its "outgoing" neighbors visibility?
    // Let's just do a simple reachability check.
    // Actually, simple "toggle children" is hard because it's a DAG.
    // Let's stick to simple: If a node is in `collapsedNodes`, hide all nodes that are ONLY reachable via this node?
    // Too complex for a first pass.
    // Let's try Reagraph's built-in clustering or just simple visibility toggling if possible.
    // "Collapsible nodes" usually implies a tree structure.
    // Let's try to implement a simple "Hide successors" logic.
    // For now, let's just render the full graph and handle selection.

    // Changing approach: Reagraph doesn't have built-in "collapsible" props for generic graphs easily exposed without filtering data.
    // We will just render all for now, and maybe add a "Hide" context menu action later if needed.
    return { nodes: allNodes, edges: allEdges };
  }, [commits]);
  // Let's implement: Click node -> add to `collapsedNodes`.
  // Filter: If a node is in `collapsedNodes`, we don't render its neighbors that are "children" (i.e. sources of edges pointing to it).
  // But wait, edges are Source(Child) -> Target(Parent).
  // So if I collapse a Parent, should I hide Children? Or if I collapse a Child, hide Parents?
  // Usually "Collapse" means "Hide details/sub-items".

  const {
    selections,
    actives,
    onNodeClick,
    onCanvasClick,
    // onNodePointerOver,
    // onNodePointerOut
  } = useSelection({
    ref: graphRef,
    nodes: nodes,
    edges: edges,
    pathSelectionType: 'out', // Highlight paths
    // pathHoverQueue: []
  });

  // Custom click handler to toggle collapse
  // Custom click handler to toggle collapse
  const handleNodeClick = useCallback((node: GraphNode) => {
    if (onNodeClick) {
      onNodeClick(node);
    }
  }, [onNodeClick]);

  return (
    <div className="w-full h-full border rounded-lg overflow-hidden bg-background relative relative" style={{ background: isDark ? '#020617' : '#ffffff' }}>
      <GraphCanvas
        ref={graphRef}
        nodes={nodes}
        edges={edges}
        theme={isDark ? {
          canvas: { background: '#020617' },
          node: {
            fill: '#3b82f6',
            activeFill: '#eab308',
            opacity: 1,
            selectedOpacity: 1,
            inactiveOpacity: 0.2,
            label: { color: '#f8fafc', activeColor: '#eab308' }
          },
          ring: { fill: '#ffffff', activeFill: '#eab308' },
          edge: {
            fill: '#475569',
            activeFill: '#cbd5e1',
            opacity: 0.5,
            selectedOpacity: 1,
            inactiveOpacity: 0.1,
            label: { color: '#f8fafc', activeColor: '#eab308', fontSize: 6 }
          },
          arrow: {
            fill: '#475569',
            activeFill: '#cbd5e1'
          },
          lasso: {
            background: 'rgba(255, 255, 255, 0.1)',
            border: '#ffffff'
          }
        } : {
          // Light theme defaults
          canvas: { background: '#ffffff' },
          node: {
            fill: '#3b82f6',
            activeFill: '#eab308',
            opacity: 1,
            selectedOpacity: 1,
            inactiveOpacity: 0.2,
            label: { color: '#334155', stroke: '#ffffff', activeColor: '#eab308' }
          },
          ring: { fill: '#000000', activeFill: '#eab308' },
          edge: {
            fill: '#cbd5e1',
            activeFill: '#64748b',
            opacity: 0.5,
            selectedOpacity: 1,
            inactiveOpacity: 0.1,
            label: { color: '#334155', stroke: '#ffffff', activeColor: '#eab308', fontSize: 6 }
          },
          arrow: {
            fill: '#cbd5e1',
            activeFill: '#64748b'
          },
          lasso: {
            background: 'rgba(0, 0, 0, 0.1)',
            border: '#000000'
          }
        }}
        selections={selections}
        actives={actives}
        onNodeClick={handleNodeClick}
        onCanvasClick={onCanvasClick}
        draggable
        animated={true}
        layoutType="forceDirected2d"
        labelType="all" // Show all labels or 'visible'
        sizingType="none" // 'centrality' or 'none'
      />

      <div className="absolute top-4 right-4 bg-background/80 p-2 rounded text-xs shadow-sm backdrop-blur-sm pointer-events-none border text-foreground z-10">
        {commits.length} commits
      </div>
    </div>
  );
}
