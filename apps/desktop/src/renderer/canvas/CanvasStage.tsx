/**
 * B0 canvas stage: neutral example-node grid + quick toolbar + dock entries.
 * NOT a production canvas engine — nodes are plain DOM rendered from the neutral
 * CanvasDocument via the adapter boundary. Real engine comes in B1+.
 */
import * as React from 'react';
import { LayoutGrid, Map as MapIcon, BarChart3, Sparkles, Copy, Expand, WandSparkles } from 'lucide-react';
import { IconButton } from '../components/ui/primitives';
import type { CanvasDocument, CanvasEngineAdapter, CanvasNode } from '../contract/contracts';
import { MOCK_BADGE } from '../data/mock/fixtures';

interface Props {
  adapter: MockAdapterLike;
  document: CanvasDocument;
  selectedIds: string[];
  onSelect: (id: string | null) => void;
  onTidy: () => void;
  onCost: () => void;
  minimapOpen: boolean;
  onToggleMinimap: () => void;
  onQuickCommand: (command: string, node: CanvasNode) => void;
}
// Structural type to avoid importing the concrete class (keeps engine boundary neutral).
type MockAdapterLike = CanvasEngineAdapter & { moveNode(nodeId: string, dx: number, dy: number): void };

const KIND_LABEL: Record<CanvasNode['kind'], string> = {
  image: '图片', video: '视频', text: '文字', reference: '参考', group: '分组', agentTask: '结果'
};

export function CanvasStage({
  adapter, document: doc, selectedIds, onSelect, onTidy, onCost,
  minimapOpen, onToggleMinimap, onQuickCommand
}: Props) {
  const dragging = React.useRef<{ id: string; x: number; y: number } | null>(null);

  const onNodePointerDown = (e: React.PointerEvent, node: CanvasNode) => {
    if ((e.target as HTMLElement).closest('[data-quick-bar]')) return;
    e.stopPropagation();
    onSelect(node.id);
    dragging.current = { id: node.id, x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onNodePointerMove = (e: React.PointerEvent) => {
    const d = dragging.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (dx !== 0 || dy !== 0) {
      adapter.moveNode(d.id, dx, dy);
      d.x = e.clientX; d.y = e.clientY;
    }
  };
  const onNodePointerUp = () => { dragging.current = null; };

  return (
    <div data-testid="canvas-stage" className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-jy-bg"
      onPointerDown={() => onSelect(null)}>
      {/* Subtle grid — CSS only, not an engine */}
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-40"
        style={{ backgroundImage: 'radial-gradient(var(--jy-border) 1px, transparent 1px)', backgroundSize: '24px 24px' }} />

      {/* Mock banner */}
      <div data-testid="mock-banner"
        className="absolute left-4 top-4 z-10 rounded-jy-sm border border-jy-border bg-jy-surface/90 px-2.5 py-1 text-2xs text-jy-text-secondary">
        {MOCK_BADGE} · 示例节点布局（非生产画布引擎）
      </div>

      {/* Nodes from neutral document */}
      <div className="absolute inset-0" style={{ transform: `translate(${doc.viewport.x}px, ${doc.viewport.y}px) scale(${doc.viewport.zoom})`, transformOrigin: '0 0' }}>
        {doc.nodes.map(node => {
          const isSelected = selectedIds.includes(node.id);
          return (
            <div key={node.id} data-testid={`canvas-node-${node.id}`}
              onPointerDown={(e) => onNodePointerDown(e, node)}
              onPointerMove={onNodePointerMove}
              onPointerUp={onNodePointerUp}
              className={[
                'absolute cursor-grab select-none rounded-jy-md border bg-jy-surface shadow-jy-1 active:cursor-grabbing',
                isSelected ? 'border-jy-brand ring-2 ring-jy-focus-ring' : 'border-jy-border hover:border-jy-border-strong'
              ].join(' ')}
              style={{ left: node.x, top: node.y, width: node.width, height: node.height }}>
              <div className="flex items-center justify-between border-b border-jy-border px-2 py-1 text-2xs text-jy-text-secondary">
                <span>{KIND_LABEL[node.kind]}</span>
                {node.mockNote && <span className="text-jy-text-muted">示例</span>}
              </div>
              <div className="flex items-center gap-2 px-2 py-1.5">
                {node.preview && <img src={node.preview} alt="" className="h-12 w-16 shrink-0 rounded-jy-sm object-cover" />}
                <span className="line-clamp-2 text-xs text-jy-text">{node.title}</span>
              </div>
              {/* Quick toolbar appears only for single selected node */}
              {isSelected && selectedIds.length === 1 && (
                <div data-quick-bar data-testid="asset-quick-bar"
                  className="absolute -top-9 left-0 flex items-center gap-1 rounded-jy-md border border-jy-border bg-jy-surface px-1 py-0.5 shadow-jy-2"
                  onPointerDown={e => e.stopPropagation()}>
                  <IconButton label="生成变体（Mock）" icon={Copy} size="sm" onClick={() => onQuickCommand('variant', node)} data-testid="quick-variant" />
                  <IconButton label="高清（Mock）" icon={Expand} size="sm" onClick={() => onQuickCommand('upscale', node)} data-testid="quick-upscale" />
                  <IconButton label="换场景（Mock）" icon={WandSparkles} size="sm" onClick={() => onQuickCommand('scene', node)} data-testid="quick-scene" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom-right dock: three entries */}
      <div data-testid="canvas-dock" className="absolute bottom-4 right-4 z-10 flex items-center gap-2">
        <IconButton label="一键整理画布（Mock 布局）" icon={LayoutGrid} onClick={onTidy} data-testid="dock-tidy" />
        <IconButton label={minimapOpen ? '收起小地图' : '展开小地图'} icon={MapIcon} onClick={onToggleMinimap}
          data-testid="dock-minimap" />
        <IconButton label="消耗统计（示例数据）" icon={BarChart3} onClick={onCost} data-testid="dock-cost" />
      </div>

      {minimapOpen && (
        <div data-testid="minimap" className="absolute bottom-16 right-4 z-10 w-40 rounded-jy-md border border-jy-border bg-jy-surface/95 p-2 shadow-jy-2">
          <div className="mb-1 flex items-center gap-1 text-2xs text-jy-text-secondary"><Sparkles size={11} /> 小地图 · {MOCK_BADGE}</div>
          <div className="relative h-20 rounded-jy-sm border border-jy-border bg-jy-surface-2">
            {doc.nodes.map(n => (
              <span key={n.id} data-testid={`minimap-node-${n.id}`}
                className={['absolute rounded-[1px]', selectedIds.includes(n.id) ? 'bg-jy-brand' : 'bg-jy-text-muted'].join(' ')}
                style={{ left: `${Math.min(90, (n.x / 1000) * 100)}%`, top: `${Math.min(80, (n.y / 600) * 100)}%`, width: 6, height: 4 }} />
            ))}
          </div>
        </div>
      )}

      {!doc.nodes.length && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-jy-text-muted">暂无示例节点</div>
      )}
    </div>
  );
}
