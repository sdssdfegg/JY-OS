/**
 * PHASE-1A B0 official AI Canvas workbench page.
 * Real, operable React UI with explicit Mock data. NOT a production canvas engine.
 * Engine access is confined to the neutral adapter boundary for B1+ replacement.
 */
import * as React from 'react';
import { Badge } from '../components/ui/primitives';
import type { ModulePageProps } from '../types/navigation';
import type { AgentContext, CanvasDocument, TaskView, CostSummary } from '../contract/contracts';
import { MockCommandExecutor } from '../data/mock/executor';
import { MockCanvasEngineAdapter } from '../canvas/mock-adapter';
import { CanvasStage } from '../canvas/CanvasStage';
import { CreationPanel } from '../canvas/CreationPanel';
import { MOCK_BADGE, MOCK_SELECTION } from '../data/mock/fixtures';
import { CanvasSelectionContext } from '../canvas/selection-context';

export function CanvasPage({ module }: ModulePageProps) {
  const { setContext: setAgentContext } = React.useContext(CanvasSelectionContext);
  // Stable instances for the session (B0 uses Mock only).
  const executor = React.useMemo(() => new MockCommandExecutor(), []);
  const adapter = React.useMemo(() => new MockCanvasEngineAdapter(), []);
  const [doc, setDoc] = React.useState<CanvasDocument>(() => adapter.getDocument());
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [minimapOpen, setMinimapOpen] = React.useState(false);
  const [notice, setNotice] = React.useState('');
  const [cost, setCost] = React.useState<CostSummary | null>(null);
  const [menu, setMenu] = React.useState<{ x: number; y: number; nodeId?: string } | null>(null);

  React.useEffect(() => adapter.subscribe(() => setDoc(adapter.getDocument())), [adapter]);

  const selectedNode = selectedIds.length === 1 ? doc.nodes.find(n => n.id === selectedIds[0]) : undefined;
  // Publish read-only selection context to the top Agent popover (via App-level bridge).
  React.useEffect(() => {
    const ctx: AgentContext = {
      selectedNodeId: selectedNode?.id,
      selectedAssetId: selectedNode?.assetId,
      selectedTitle: selectedNode?.title,
      selectionSnapshot: MOCK_SELECTION // explicitly Mock read-only snapshot for B0 context display
    };
    setAgentContext(ctx);
  }, [selectedNode, setAgentContext]);

  const onSelect = (id: string | null) => {
    const next = id ? [id] : [];
    adapter.setSelection(next);
    setSelectedIds(next);
  };

  const doTidy = async () => {
    const tidied = await executor.tidyCanvas(adapter.getDocument());
    adapter.applyTidy(tidied);
    setDoc(adapter.getDocument());
    setNotice('已按示例规则整理节点（Mock 布局，未改变素材数据）。');
  };

  const doQuick = async (command: string, nodeId: string) => {
    setNotice(`已触发 Mock 示例命令：${command} · ${nodeId}（B0 仅展示交互，不执行真实生成）。`);
  };

  const showCost = async () => { setCost(await executor.getCostSummary()); };

  const onContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setMenu({ x: e.clientX, y: e.clientY, nodeId: selectedNode?.id });
  };

  return (
    <div data-testid="canvas-page" className="flex h-full min-h-0 w-full" onContextMenu={onContextMenu}>
      {/* Main stage + dock */}
      <CanvasStage
        adapter={adapter}
        document={doc}
        selectedIds={selectedIds}
        onSelect={onSelect}
        onTidy={doTidy}
        onCost={showCost}
        minimapOpen={minimapOpen}
        onToggleMinimap={() => setMinimapOpen(v => !v)}
        onQuickCommand={(cmd, node) => { void doQuick(cmd, node.id); }}
      />

      {/* Right creation panel */}
      <CreationPanel executor={executor} selectedNode={selectedNode}
        onSubmitted={(task: TaskView) => setNotice(`已创建 Mock 任务 ${task.taskId}（非真实生成）。`)}
        notice={notice} />

      {/* Right-click context menu (basic interaction) */}
      {menu && (
        <div data-testid="canvas-context-menu" role="menu"
          className="fixed z-50 w-48 rounded-jy-md border border-jy-border bg-jy-surface py-1 shadow-jy-2"
          style={{ left: menu.x, top: menu.y }}
          onClick={() => setMenu(null)}>
          <div className="px-3 py-1 text-2xs text-jy-text-muted">{MOCK_BADGE} · 右键命令</div>
          <button role="menuitem" data-testid="ctx-variant" className="block w-full px-3 py-1.5 text-left text-xs text-jy-text hover:bg-jy-surface-2" onClick={() => selectedNode && doQuick('variant', selectedNode.id)}>生成变体（Mock）</button>
          <button role="menuitem" data-testid="ctx-continue" className="block w-full px-3 py-1.5 text-left text-xs text-jy-text hover:bg-jy-surface-2" onClick={() => selectedNode && doQuick('continue', selectedNode.id)}>继续创作（Mock）</button>
          <button role="menuitem" data-testid="ctx-deselect" className="block w-full px-3 py-1.5 text-left text-xs text-jy-text hover:bg-jy-surface-2" onClick={() => onSelect(null)}>取消选择</button>
        </div>
      )}

      {/* Cost stats overlay */}
      {cost && (
        <div data-testid="cost-overlay" className="absolute bottom-16 left-1/2 z-40 -translate-x-1/2 rounded-jy-lg border border-jy-border bg-jy-surface px-4 py-3 shadow-jy-3">
          <div className="flex items-center gap-2"><Badge tone="neutral">{MOCK_BADGE}</Badge><span className="text-sm font-medium text-jy-text">消耗统计</span></div>
          <p data-testid="cost-note" className="mt-2 text-xs text-jy-text-secondary">{cost.note}</p>
          <p className="mt-1 text-2xs text-jy-text-muted">合计 {cost.currency}{cost.total} · 任务 {cost.tasks} · 未接入真实计费</p>
          <button data-testid="cost-close" className="mt-2 text-xs text-jy-brand-strong" onClick={() => setCost(null)}>关闭</button>
        </div>
      )}

      <span data-testid="canvas-module-label" className="sr-only">{module.label}</span>
    </div>
  );
}
