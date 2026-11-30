import { Handle, Position } from '@xyflow/react';
import type { CanvasNode } from '../domain/model';
import { ASSET_URLS } from '../domain/model';

export function NodeCard({ node, selected = false, onEdit, onTask, showHandles = true }: { node: CanvasNode; selected?: boolean; onEdit?: (text: string) => void; onTask?: () => void; showHandles?: boolean }) {
  const asset = node.assetIds[0] as keyof typeof ASSET_URLS | undefined;
  return <article className={'node-card node-' + node.kind + (selected ? ' is-selected' : '')} data-node-id={node.id}>
    {showHandles && node.ports.some((port) => port.direction === 'input') && <Handle type="target" position={Position.Left} id="in" />}
    <header><span className="node-kind">{node.kind}</span><strong>{node.title}</strong><span className="node-grip" aria-hidden="true">⠿</span></header>
    {node.kind === 'group' ? <p className="muted">自由组织容器 · 不代表流程步骤</p> : null}
    {node.kind === 'text' ? <textarea aria-label="文本节点内容" value={node.text ?? ''} onChange={(event) => onEdit?.(event.target.value)} /> : null}
    {(node.kind === 'image' || node.kind === 'reference') && asset ? <img className="node-image" src={ASSET_URLS[asset]} alt="本地测试素材" draggable={false} /> : null}
    {node.kind === 'reference' && node.assetIds.length > 1 ? <small>+{node.assetIds.length - 1} 个参考素材</small> : null}
    {node.kind === 'modelTask' ? <div className="task-row"><span className={'task-state state-' + node.taskStatus}>{node.taskStatus}</span><button onClick={onTask}>模拟状态</button></div> : null}
    {node.kind === 'output' ? <p className="muted">输出占位 · 可独立摆放</p> : null}
    {showHandles && node.ports.some((port) => port.direction === 'output') && <Handle type="source" position={Position.Right} id="out" />}
  </article>;
}
