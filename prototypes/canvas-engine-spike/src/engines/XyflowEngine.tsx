import { useCallback, useMemo, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Background, BackgroundVariant, Controls, MiniMap, ReactFlow, type Node, type Edge, type OnConnect } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { EngineProps } from './contracts';
import { XyflowNode } from './XyflowNode';

const nodeTypes = { canvas: XyflowNode };

export function XyflowEngine(props: EngineProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const marqueeRef = useRef<HTMLDivElement>(null);
  const dragPositions = useRef<Map<string, { x: number; y: number }>>(new Map());
  const pendingSource = useRef<string | null>(null);
  const suppressPaneClick = useRef(false);
  const latest = useRef(props);
  latest.current = props;

  const portClick = useCallback((nodeId: string, direction: 'input' | 'output') => {
    if (direction === 'output') {
      pendingSource.current = nodeId;
      latest.current.onSelect([nodeId]);
      return;
    }
    if (pendingSource.current) {
      latest.current.onConnect(pendingSource.current, nodeId);
      pendingSource.current = null;
    }
  }, []);

  const onPointerDownCapture = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (!target.closest('.react-flow__pane') ||
        target.closest('.react-flow__node, .react-flow__edge, .react-flow__controls, .react-flow__minimap, .react-flow__panel')) return;

    // This is a real pointer-driven marquee on the blank canvas pane. It is kept
    // separate from React Flow's internal selection state so the domain Store
    // remains authoritative and the same selection contract is used by A/B/C.
    event.preventDefault();
    event.stopPropagation();
    const surface = surfaceRef.current;
    const marquee = marqueeRef.current;
    if (!surface || !marquee) return;
    const rect = surface.getBoundingClientRect();
    const startX = event.clientX - rect.left;
    const startY = event.clientY - rect.top;
    let moved = false;

    const onMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - rect.left - startX;
      const dy = moveEvent.clientY - rect.top - startY;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      if (!moved) return;
      Object.assign(marquee.style, {
        display: 'block',
        left: Math.min(startX, startX + dx) + 'px',
        top: Math.min(startY, startY + dy) + 'px',
        width: Math.abs(dx) + 'px',
        height: Math.abs(dy) + 'px',
      });
    };
    const onUp = (upEvent: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      marquee.style.display = 'none';
      const dx = upEvent.clientX - rect.left - startX;
      const dy = upEvent.clientY - rect.top - startY;
      if (!moved) {
        latest.current.onSelect([]);
        return;
      }
      suppressPaneClick.current = true;
      window.setTimeout(() => { suppressPaneClick.current = false; }, 0);
      const left = Math.min(startX, startX + dx);
      const right = Math.max(startX, startX + dx);
      const top = Math.min(startY, startY + dy);
      const bottom = Math.max(startY, startY + dy);
      const { document, viewport } = latest.current;
      const selected = document.nodes.filter((node) => {
        // A Group participates in marquee selection by its title strip, not its
        // full spatial container, so it cannot swallow every child selection.
        const nodeTop = node.y;
        const nodeBottom = node.kind === 'group' ? node.y + 48 : node.y + node.height;
        const nodeLeft = node.x;
        const nodeRight = node.x + node.width;
        const screenLeft = viewport.x + nodeLeft * viewport.zoom;
        const screenRight = viewport.x + nodeRight * viewport.zoom;
        const screenTop = viewport.y + nodeTop * viewport.zoom;
        const screenBottom = viewport.y + nodeBottom * viewport.zoom;
        return screenLeft <= right && screenRight >= left && screenTop <= bottom && screenBottom >= top;
      }).map((node) => node.id);
      latest.current.onSelect(upEvent.shiftKey ? [...new Set([...latest.current.selection.nodeIds, ...selected])] : selected);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  }, []);

  const nodes: Node[] = useMemo(() => props.document.nodes.map((node) => ({
    id: node.id, type: 'canvas', position: { x: node.x, y: node.y }, width: node.width, height: node.height,
    zIndex: node.kind === 'group' ? 0 : node.zIndex,
    selected: props.selection.nodeIds.includes(node.id),
    style: { pointerEvents: node.kind === 'group' ? 'none' : 'auto' },
    data: {
      node, onEditText: props.onEditText, onTask: props.onTask, onResizeNode: props.onResizeNode,
      onEditStart: props.onBeginGesture, onEditEnd: props.onEndGesture,
      onFocusNode: (nodeId: string) => props.onSelect([nodeId]), onPortClick: portClick,
    },
    draggable: true, selectable: true,
  })), [props.document.nodes, props.selection.nodeIds, props.onEditText, props.onTask, props.onResizeNode, props.onBeginGesture, props.onEndGesture, props.onSelect, portClick]);

  const edges: Edge[] = useMemo(() => props.document.edges.map((edge) => ({
    id: edge.id, source: edge.source, sourceHandle: edge.sourcePort, target: edge.target, targetHandle: edge.targetPort,
    type: 'smoothstep', animated: false, selectable: true, deletable: false,
    style: { stroke: props.selection.edgeId === edge.id ? '#536fd0' : '#7182a6', strokeWidth: props.selection.edgeId === edge.id ? 3 : 2 },
  })), [props.document.edges, props.selection.edgeId]);

  const onConnect: OnConnect = (connection) => {
    if (connection.source && connection.target) props.onConnect(connection.source, connection.target);
  };

  return <div ref={surfaceRef} className="engine-surface" data-engine="xyflow" data-testid="engine-surface" onPointerDownCapture={onPointerDownCapture}>
    <ReactFlow
      nodes={nodes} edges={edges} nodeTypes={nodeTypes} onConnect={onConnect}
      onNodesDelete={(deleted) => props.onDeleteNodes(deleted.map((node) => node.id))}
      onEdgesDelete={(deleted) => deleted.forEach((edge) => props.onDeleteEdge(edge.id))}
      onNodeClick={(event, node) => {
        const current = latest.current.selection.nodeIds;
        const next = event.shiftKey
          ? (current.includes(node.id) ? current.filter((id) => id !== node.id) : [...current, node.id])
          : [node.id];
        latest.current.onSelect(next);
      }}
      onPaneClick={() => { if (suppressPaneClick.current) return; props.onSelect([]); }}
      onSelectionChange={({ nodes: selectedNodes, edges: selectedEdges }) => {
        const ids = selectedNodes.map((node) => node.id);
        const current = latest.current.selection.nodeIds;
        if (ids.length !== current.length || ids.some((id, index) => id !== current[index])) props.onSelect(ids);
        // Empty edge selection must not override a domain edge selection made
        // from the shared relationship list. Pane/node handlers clear it explicitly.
        const selectedEdgeId = selectedEdges[0]?.id;
        if (selectedEdgeId && selectedEdgeId !== latest.current.selection.edgeId) props.onSelectEdge(selectedEdgeId);
      }}
      onNodeDragStart={(_, node, draggedNodes) => {
        props.onBeginGesture();
        const moving = draggedNodes.length ? draggedNodes : [node];
        dragPositions.current = new Map(moving.map((item) => [item.id, { x: item.position.x, y: item.position.y }]));
      }}
      onNodeDrag={(_, node, draggedNodes) => {
        const moving = draggedNodes.length ? draggedNodes : [node];
        const previous = dragPositions.current.get(node.id);
        if (!previous) return;
        const dx = node.position.x - previous.x, dy = node.position.y - previous.y;
        if (dx || dy) {
          props.onMoveNodes(moving.map((item) => item.id), dx, dy);
          for (const item of moving) {
            const old = dragPositions.current.get(item.id);
            if (old) dragPositions.current.set(item.id, { x: old.x + dx, y: old.y + dy });
          }
        }
      }}
      onNodeDragStop={() => { dragPositions.current.clear(); props.onEndGesture(); }}
      viewport={props.viewport} onViewportChange={props.onViewportChange}
      onEdgeClick={(_, edge) => props.onSelectEdge(edge.id)}
      fitView={false}
      selectionOnDrag={false}
      panOnDrag={[1, 2]}
      nodesDraggable nodesConnectable elementsSelectable deleteKeyCode={null}
      proOptions={{ hideAttribution: false }}
      onInit={(instance) => props.onReady({ renderedObjects: instance.getNodes().length + instance.getEdges().length, renderer: 'React Flow / DOM' })}
    >
      <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="#d9deea" />
      <MiniMap pannable zoomable /><Controls />
    </ReactFlow>
    <div ref={marqueeRef} className="selection-marquee xyflow-selection-marquee" aria-hidden="true" />
  </div>;
}
