import { Handle, NodeResizer, Position, type Node, type NodeProps } from '@xyflow/react';
import type { CanvasNode } from '../domain/model';
import { NodeCard } from './NodeCard';
type Data = {
  node: CanvasNode; onEditText: (id: string, text: string) => void; onTask: (id: string) => void;
  onResizeNode: (id: string, width: number, height: number) => void;
  onEditStart: () => void; onEditEnd: () => void; onFocusNode: (nodeId: string) => void;
  onPortClick: (nodeId: string, direction: 'input' | 'output') => void;
};
type CanvasFlowNode = Node<Data, 'canvas'>;
export function XyflowNode({ data, selected }: NodeProps<CanvasFlowNode>) {
  const node = data.node;
  return <div className="xyflow-node-shell" data-node-id={node.id}>
    {node.ports.some((port) => port.direction === 'input') && <Handle type="target" position={Position.Left} id="in" />}
    {/* UI-04-REUSE-CONNECTION-FIX: XYFlow uses its native Handle drag-to-connect only.
        The DOM .dom-port buttons previously overlapped these Handles and intercepted
        mousedown, causing the node to drag instead of creating a connection. */}
    <NodeCard node={node} selected={selected} onEdit={(text) => data.onEditText(node.id, text)}
      onTask={() => data.onTask(node.id)} onEditStart={data.onEditStart} onEditEnd={data.onEditEnd}
      onFocusNode={data.onFocusNode} showDomPorts={false} />
    {node.ports.some((port) => port.direction === 'output') && <Handle type="source" position={Position.Right} id="out" />}
    <NodeResizer isVisible={selected} minWidth={190} minHeight={110} onResizeEnd={(_, params) => data.onResizeNode(node.id, params.width, params.height)} />
  </div>;
}
