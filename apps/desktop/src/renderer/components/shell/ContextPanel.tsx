import type { NavItem } from '../../types/navigation';

interface ContextPanelProps {
  current: NavItem | undefined;
}

export function ContextPanel({ current }: ContextPanelProps) {
  return (
    <aside data-testid="context-panel"
      className="flex h-full shrink-0 flex-col border-l border-jy-border bg-jy-surface"
      style={{ width: 'var(--jy-w-context)' }}>
      <div className="flex h-11 shrink-0 items-center border-b border-jy-border px-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-jy-text-secondary">上下文</h2>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        {/* Real empty state: no selection / no contextual data in this stage. */}
        <div data-testid="context-empty" className="rounded-jy-md border border-dashed border-jy-border bg-jy-surface-2 px-3 py-6 text-center">
          <p className="text-sm text-jy-text-secondary">选择内容后，这里将显示相关信息。</p>
          <p className="mt-1.5 text-jy-2xs text-jy-text-muted">本阶段没有可展示的选中对象或运行状态。</p>
        </div>

        {current && (
          <div className="mt-5">
            <h3 className="text-jy-2xs font-medium uppercase tracking-wider text-jy-text-muted">当前页面</h3>
            <p className="mt-1.5 text-sm font-medium text-jy-text">{current.label}</p>
            <p className="mt-1 text-xs leading-relaxed text-jy-text-secondary">{current.description}</p>
            {current.status === 'planned' && (
              <p className="mt-3 text-jy-2xs text-jy-text-muted">状态：尚未接入</p>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
