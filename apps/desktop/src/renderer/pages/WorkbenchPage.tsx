import { ArrowUpRight, FolderOpen, Sparkles } from 'lucide-react';
import { Badge } from '../components/ui/primitives';
import { NAV_GROUPS } from '../state/navigation';
import type { NavItem } from '../types/navigation';

interface WorkbenchPageProps {
  onNavigate: (id: string) => void;
}

const ENTRY_GROUPS = [
  { group: NAV_GROUPS[1], title: '创作工具', hint: '从想法到可交付内容的创作链路' },
  { group: NAV_GROUPS[2], title: '智能能力', hint: '扩展与自动化工作流' }
];

function EntryCard({ item, onNavigate }: { item: NavItem; onNavigate: (id: string) => void }) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      data-testid={`entry-${item.id}`}
      onClick={() => onNavigate(item.id)}
      className="group flex flex-col items-start gap-2 rounded-jy-md border border-jy-border bg-jy-surface p-4 text-left transition-[border-color,background-color,box-shadow] duration-[120ms] hover:border-jy-border-strong hover:bg-jy-surface-2 hover:shadow-jy-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jy-focus-ring"
    >
      <div className="flex w-full items-start justify-between">
        <span className="flex size-8 items-center justify-center rounded-jy-md bg-jy-surface-2 text-jy-text-secondary group-hover:text-jy-brand-strong" aria-hidden>
          <Icon size={18} />
        </span>
        <ArrowUpRight size={14} className="text-jy-text-muted opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
      </div>
      <div className="flex w-full items-center gap-2">
        <span className="text-sm font-medium text-jy-text">{item.label}</span>
        {item.status === 'planned' && <Badge tone="neutral">规划中</Badge>}
      </div>
      <span className="text-xs leading-relaxed text-jy-text-secondary">{item.description}</span>
    </button>
  );
}

export function WorkbenchPage({ onNavigate }: WorkbenchPageProps) {
  return (
    <div data-testid="workbench" className="mx-auto w-full max-w-jy-content px-6 py-7">
      {/* Welcome */}
      <section aria-labelledby="wb-heading">
        <div className="flex items-center gap-2 text-jy-2xs font-medium uppercase tracking-[0.18em] text-jy-text-muted">
          <Sparkles size={13} aria-hidden />
          <span>JY-OS 创作工作台</span>
        </div>
        <h2 id="wb-heading" className="mt-2 text-2xl font-semibold tracking-tight text-jy-text">开始你的创作工作流</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-jy-text-secondary">
          JY-OS 将创作工具、智能能力与素材管理整合在同一桌面工作台中。
          从画布构思到图像、视频与详情页产出，你可以在这里组织完整的 AI 创作流程。
        </p>
      </section>

      {/* Entry groups */}
      <div className="mt-8 flex flex-col gap-8">
        {ENTRY_GROUPS.map(({ group, title, hint }) => (
          <section key={group.id} aria-labelledby={`group-${group.id}`}>
            <div className="mb-3 flex items-baseline gap-3">
              <h3 id={`group-${group.id}`} className="text-sm font-semibold text-jy-text">{title}</h3>
              <span className="text-jy-2xs text-jy-text-muted">{hint}</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {group.items.map(item => <EntryCard key={item.id} item={item} onNavigate={onNavigate} />)}
            </div>
          </section>
        ))}
      </div>

      {/* Real empty state — no fabricated projects or metrics. */}
      <section className="mt-8" aria-labelledby="recent-heading">
        <h3 id="recent-heading" className="mb-3 text-sm font-semibold text-jy-text">最近工作区</h3>
        <div data-testid="projects-empty"
          className="flex flex-col items-center justify-center rounded-jy-lg border border-dashed border-jy-border bg-jy-surface px-6 py-12 text-center">
          <span className="flex size-10 items-center justify-center rounded-jy-pill bg-jy-surface-2 text-jy-text-muted" aria-hidden>
            <FolderOpen size={20} />
          </span>
          <p className="mt-3 text-sm font-medium text-jy-text">还没有工作区</p>
          <p className="mt-1 text-xs text-jy-text-secondary">创建内容后，工作区会显示在这里。</p>
        </div>
      </section>
    </div>
  );
}
