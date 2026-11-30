import { useCallback, useMemo, useRef } from 'react';
import { Background, BackgroundVariant, Controls, MiniMap, ReactFlow, type Node, type Edge, type OnConnect } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { EngineProps } from './contracts';
import { XyflowNode } from './XyflowNode';
const nodeTypes = { canvas: XyflowNode };
export function XyflowEngine(props: EngineProps) {
  const dragPositions = useRef<Map<string, { x: number; y: number }>>(new Map());
  const pendingSource = useRef<string | null>(null);
  const portClick = useCallback((nodeId: string, direction: 'input' | 'output') => {
    if (direction === 'output') {
      pendingSource.current = nodeId;
      props.onSelect([nodeId]);
      return;
    }
    if (pendingSource.current) {
      props.onConnect(pendingSource.current, nodeId);
      pendingSource.current = null;
    }
  }, [props.onSelect, props.onConnect]);
  const nodes: Node[] = useMemo(() => props.document.nodes.map((node) => ({
    id: node.id, type: 'canvas', position: { x: node.x, y: node.y }, width: node.width, height: node.height,
    zIndex: node.kind === 'group' ? 0 : node.zIndex, selected: props.selection.nodeIds.includes(node.id),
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
  const onConnect: OnConnect = (connection) => { if (connection.source && connection.target) props.onConnect(connection.source, connection.target); };
  return <div className="engine-surface" data-engine="xyflow" data-testid="engine-surface">
    <ReactFlow
      nodes={nodes} edges={edges} nodeTypes={nodeTypes} onConnect={onConnect}
      onNodesDelete={(deleted) => props.onDeleteNodes(deleted.map((node) => node.id))}
      onEdgesDelete={(deleted) => deleted.forEach((edge) => props.onDeleteEdge(edge.id))}
      onNodeClick={(event, node) => {
        const current = props.selection.nodeIds;
        const next = event.shiftKey
          ? (current.includes(node.id) ? current.filter((id) => id !== node.id) : [...current, node.id])
          : [node.id];
        props.onSelect(next);
      }}
      onPaneClick={() => props.onSelect([])}
      onSelectionChange={({ nodes: selectedNodes, edges: selectedEdges }) => {
        props.onSelect(selectedNodes.map((node) => node.id));
        props.onSelectEdge(selectedEdges[0]?.id ?? null);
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
      fitView={false} selectionOnDrag selectionKeyCode="Shift" multiSelectionKeyCode="Shift"
      panOnDrag={[1, 2]} nodesDraggable nodesConnectable elementsSelectable deleteKeyCode={null}
      proOptions={{ hideAttribution: false }}
      onInit={(instance) => props.onReady({ renderedObjects: instance.getNodes().length + instance.getEdges().length, renderer: 'React Flow / DOM' })}
    >
      <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="#d9deea" />
      <MiniMap pannable zoomable /><Controls />
    </ReactFlow>
  </div>;
}
