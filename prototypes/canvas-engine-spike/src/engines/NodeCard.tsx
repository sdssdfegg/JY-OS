import type { PointerEvent as ReactPointerEvent } from 'react';
import type { CanvasNode } from '../domain/model';
import { ASSET_URLS } from '../domain/model';
export function NodeCard({ node, selected = false, onEdit, onTask, onPortClick, onResizeStart, onEditStart, onEditEnd, onFocusNode, showDomPorts = true }: {
  node: CanvasNode; selected?: boolean; onEdit?: (text: string) => void; onTask?: () => void;
  onPortClick?: (nodeId: string, direction: 'input' | 'output') => void;
  onResizeStart?: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onEditStart?: () => void; onEditEnd?: () => void; onFocusNode?: (nodeId: string) => void;
  showDomPorts?: boolean;
}) {
  const asset = node.assetIds[0] as keyof typeof ASSET_URLS | undefined;
  return <article className={'node-card node-' + node.kind + (selected ? ' is-selected' : '')}
    data-node-id={node.id} aria-label={node.title} tabIndex={0} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); onFocusNode?.(node.id); } }}>
    {showDomPorts && node.ports.some((port) => port.direction === 'input') && <button className="dom-port port-input" type="button" data-port="in" aria-label="输入端口" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onPortClick?.(node.id, 'input'); }} />}
    <header><span className="node-kind">{node.kind}</span><strong>{node.title}</strong><span className="node-grip" aria-hidden="true">⠿</span></header>
    {node.kind === 'group' ? <p className="muted">自由组织容器 · 不代表流程步骤</p> : null}
    {node.kind === 'text' ? <textarea aria-label="文本节点内容" value={node.text ?? ''} onFocus={onEditStart} onBlur={onEditEnd} onPointerDown={(event) => event.stopPropagation()} onChange={(event) => onEdit?.(event.target.value)} /> : null}
    {(node.kind === 'image' || node.kind === 'reference') && asset ? <img className="node-image" src={ASSET_URLS[asset]} alt="本地合成测试素材" draggable={false} /> : null}
    {node.kind === 'reference' && node.assetIds.length > 1 ? <small>+{node.assetIds.length - 1} 个参考素材</small> : null}
    {node.kind === 'modelTask' ? <div className="task-row"><span className={'task-state state-' + node.taskStatus}>{node.taskStatus}</span><button type="button" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onTask?.(); }}>模拟状态</button></div> : null}
    {node.kind === 'output' ? <p className="muted">输出占位 · 可独立摆放</p> : null}
    {showDomPorts && node.ports.some((port) => port.direction === 'output') && <button className="dom-port port-output" type="button" data-port="out" aria-label="输出端口" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onPortClick?.(node.id, 'output'); }} />}
    <button className="resize-corner" type="button" aria-label="调整节点尺寸" onPointerDown={(event) => { event.stopPropagation(); onResizeStart?.(event); }} />
  </article>;
}
