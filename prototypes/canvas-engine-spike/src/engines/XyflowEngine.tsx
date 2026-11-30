import { useMemo, useRef } from 'react';
import { Background, BackgroundVariant, Controls, MiniMap, ReactFlow, type Node, type Edge, type NodeChange, type OnConnect, applyNodeChanges, addEdge } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { CanvasNode, CanvasViewport } from '../domain/model';
import { NodeCard } from './NodeCard';
import type { EngineProps } from './contracts';

const nodeTypes = {
  canvas: ({ data, selected }: { data: { node: CanvasNode; onEdit: (value: string) => void; onTask: () => void }; selected: boolean }) => <NodeCard node={data.node} selected={selected} onEdit={data.onEdit} onTask={data.onTask} />,
};

export function XyflowEngine(props: EngineProps & { onEditText: (id: string, text: string) => void; onTask: (id: string) => void }) {
  const drag = useRef<Map<string, { x: number; y: number }>>(new Map());
  const nodes: Node[] = useMemo(() => props.document.nodes.filter((node) => node.kind !== 'group').map((node) => ({
    id: node.id, type: 'canvas', position: { x: node.x, y: node.y }, width: node.width, height: node.height, zIndex: node.zIndex, selected: props.selection.nodeIds.includes(node.id), data: { node, onEdit: (text: string) => props.onEditText(node.id, text), onTask: () => props.onTask(node.id) },
  })), [props.document.nodes, props.selection.nodeIds, props.onEditText, props.onTask]);
  const edges: Edge[] = useMemo(() => props.document.edges.map((edge) => ({ id: edge.id, source: edge.source, sourceHandle: edge.sourcePort, target: edge.target, targetHandle: edge.targetPort, type: 'smoothstep', animated: false, style: { stroke: '#7182a6', strokeWidth: 2 } })), [props.document.edges]);
  const onConnect: OnConnect = (connection) => { if (connection.source && connection.target) props.onConnect(connection.source, connection.target); };
  const onNodesChange = (changes: NodeChange[]) => {
    const moved = changes.filter((change) => change.type === 'position' && change.position);
    if (moved.length) {
      const first = moved[0];
      if (first.type === 'position' && first.position) {
        const old = props.document.nodes.find((node) => node.id === first.id);
        if (old) props.onMoveNodes(moved.map((change) => change.id), first.position.x - old.x, first.position.y - old.y);
      }
    }
    const selected = changes.filter((change) => change.type === 'select' && change.selected).map((change) => change.id);
    if (selected.length) props.onSelect(selected);
    const remove = changes.filter((change) => change.type === 'remove').map((change) => change.id);
    if (remove.length) props.onSelect(remove);
  };
  const viewport = { x: props.viewport.x, y: props.viewport.y, zoom: props.viewport.zoom };
  return <div className="engine-surface" data-engine="xyflow">
    <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} onConnect={onConnect} onEdgesDelete={(deleted) => deleted.forEach((edge) => props.onDeleteEdge(edge.id))} onSelectionChange={({ nodes: selected }) => props.onSelect(selected.map((node) => node.id))} onMoveEnd={(_, view) => props.onViewportChange(view as CanvasViewport)} defaultViewport={viewport} fitView={false} selectionOnDrag multiSelectionKeyCode="Shift" panOnDrag={[1]} deleteKeyCode={['Backspace', 'Delete']} nodesDraggable nodesConnectable elementsSelectable proOptions={{ hideAttribution: false }} onInit={(instance) => props.onReady({ renderedObjects: instance.getNodes().length + instance.getEdges().length, renderer: 'React Flow / DOM' })}>
      <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="#d9deea" />
      <MiniMap pannable zoomable />
      <Controls />
    </ReactFlow>
  </div>;
}
