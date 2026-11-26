/** Layout-only application shell demonstration. Not a product page. */
import { Home, Bot, PenTool, AppWindow, ListChecks, Search, Bell, Settings, PanelLeftClose, Sparkles } from 'lucide-react';
import { Badge } from '../ui/primitives';
import { Section } from './Foundations';

const navItems = [
  { icon: Home, label: '首页' }, { icon: Bot, label: 'Agent' }, { icon: PenTool, label: '画布' },
  { icon: AppWindow, label: '应用' }, { icon: ListChecks, label: '任务中心' }
];

export function ShellSection() {
  return (
    <Section id="shell" title="应用骨架示意" description="左侧导航 / 顶部工具区 / 中央工作区 / 右侧上下文面板。仅展示布局行为，不含业务页面。">
      <div className="overflow-hidden rounded-jy-lg border border-jy-border bg-jy-surface shadow-jy-1">
        <div className="flex h-jy-shell-demo">
          {/* left nav */}
          <aside className="hidden w-56 shrink-0 flex-col border-r border-jy-border bg-jy-surface-2 sm:flex">
            <div className="flex h-10 items-center gap-2 border-b border-jy-border px-3 text-sm font-semibold text-jy-text"><Sparkles size={16} className="text-jy-brand" /> JY-OS</div>
            <nav className="flex flex-col gap-0.5 p-2">
              {navItems.map((it, i) => (
                <div key={it.label} className={`flex items-center gap-2 rounded-jy-md px-2.5 py-2 text-sm ${i === 2 ? 'bg-jy-selected-bg text-jy-selected-text' : 'text-jy-text-secondary'}`}>
                  <it.icon size={16} aria-hidden /> {it.label}
                  {i === 4 ? <Badge tone="brand" className="ml-auto">3</Badge> : null}
                </div>
              ))}
            </nav>
            <div className="mt-auto border-t border-jy-border p-2"><div className="flex items-center gap-2 rounded-jy-md px-2.5 py-2 text-sm text-jy-text-secondary"><Settings size={16} /> 设置</div></div>
          </aside>
          {/* main column */}
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="flex h-10 shrink-0 items-center gap-2 border-b border-jy-border px-3">
              {/* R1-05: layout illustration only — non-interactive, not a fake clickable button */}
              <span title="布局示意：折叠导航（本 Gallery 未实现交互）" className="inline-flex size-7 items-center justify-center rounded-jy-md text-jy-text-muted"><PanelLeftClose size={14} aria-hidden /></span>
              <span className="text-sm font-medium text-jy-text">商品主图项目</span>
              <span className="text-xs text-jy-text-muted">/ 工作区</span>
              <div className="ml-auto flex items-center gap-1">
                <div className="hidden h-7 w-40 items-center gap-1.5 rounded-jy-md border border-jy-border bg-jy-surface px-2 text-xs text-jy-text-muted md:flex"><Search size={13} aria-hidden /> 搜索命令…</div>
                <span title="布局示意：通知（本 Gallery 未实现交互）" className="inline-flex size-7 items-center justify-center rounded-jy-md text-jy-text-muted"><Bell size={14} aria-hidden /></span>
              </div>
            </header>
            <div className="flex min-h-0 flex-1">
              <main className="flex min-w-0 flex-1 flex-col items-center justify-center gap-2 bg-jy-bg p-6 text-center">
                <div className="rounded-jy-md border border-dashed border-jy-border bg-jy-surface px-8 py-10">
                  <p className="text-sm font-medium text-jy-text">中央工作区</p>
                  <p className="mt-1 text-xs text-jy-text-muted">实际业务内容由 UI-01 及后续工作包承载</p>
                </div>
              </main>
              <aside className="hidden w-56 shrink-0 border-l border-jy-border bg-jy-surface-2 p-3 lg:block">
                <p className="text-xs font-medium text-jy-text-secondary">上下文 / 属性面板</p>
                <p className="mt-2 text-jy-xs leading-relaxed text-jy-text-muted">按需出现、可关闭。此处仅示意结构，不是产品功能。</p>
              </aside>
            </div>
          </div>
        </div>
      </div>
      <p className="mt-3 text-xs text-jy-text-muted">窄视口下右侧面板隐藏、左导航可折叠；布局基于弹性约束，不按单一截图写死。</p>
    </Section>
  );
}
