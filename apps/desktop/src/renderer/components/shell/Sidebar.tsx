import * as React from 'react';
import { Tooltip } from '@base-ui/react/tooltip';
import { IconButton } from '../ui/primitives';
import { PanelLeftClose, PanelLeftOpen, ChevronDown } from 'lucide-react';
import { NAV_GROUPS, SETTINGS_ITEM } from '../../state/navigation';
import type { NavItem } from '../../types/navigation';

interface SidebarProps {
  currentId: string;
  onNavigate: (id: string) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

function NavButton({ item, active, collapsed, onNavigate }: {
  item: NavItem; active: boolean; collapsed: boolean; onNavigate: (id: string) => void;
}) {
  const Icon = item.icon;
  const button = (
    <button
      type="button"
      onClick={() => onNavigate(item.id)}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? item.label : undefined}
      title={collapsed ? item.label : undefined}
      data-testid={`nav-${item.id}`}
      className={[
        'group flex w-full items-center rounded-jy-md text-sm transition-colors duration-[120ms]',
        collapsed ? 'justify-center size-9' : 'gap-2.5 px-2.5 h-9',
        active
          ? 'bg-jy-selected-bg text-jy-selected-text font-medium'
          : 'text-jy-text-secondary hover:bg-jy-surface-2 hover:text-jy-text'
      ].join(' ')}
    >
      <Icon size={18} className="shrink-0" aria-hidden />
      {!collapsed && <span className="truncate">{item.label}</span>}
      {!collapsed && item.status === 'planned' && (
        <span className="ml-auto text-jy-2xs text-jy-text-muted shrink-0">规划中</span>
      )}
    </button>
  );

  // Collapsed icons need an accessible name + visible tooltip.
  if (collapsed) {
    return (
      <Tooltip.Root>
        <Tooltip.Trigger render={button} />
        <Tooltip.Portal>
          <Tooltip.Positioner side="right" sideOffset={6} className="z-jy-overlay outline-none">
            <Tooltip.Popup className="rounded-jy-sm border border-jy-border bg-jy-surface px-2 py-1 text-xs text-jy-text shadow-jy-2">
              {item.label}
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    );
  }
  return button;
}

export function Sidebar({ currentId, onNavigate, collapsed, onToggleCollapsed }: SidebarProps) {
  return (
    <aside
      data-testid="sidebar"
      className="flex h-full shrink-0 flex-col border-r border-jy-border bg-jy-surface transition-[width] duration-[180ms]"
      style={{ width: collapsed ? 'var(--jy-w-nav-collapsed)' : 'var(--jy-w-nav)' }}
    >
      {/* Brand header */}
      <div className={`flex h-14 shrink-0 items-center border-b border-jy-border ${collapsed ? 'justify-center px-2' : 'gap-2.5 px-4'}`}>
        <div className="flex size-7 shrink-0 items-center justify-center rounded-jy-md bg-jy-brand text-jy-text-on-brand text-xs font-semibold" aria-hidden>JY</div>
        {!collapsed && <span className="text-sm font-semibold tracking-wide text-jy-text">JY-OS</span>}
      </div>

      {/* Navigation groups */}
      <nav aria-label="主导航" className="min-h-0 flex-1 overflow-y-auto px-2 py-3">
        {NAV_GROUPS.map((group) => (
          <div key={group.id} className="mb-4">
            {!collapsed && (
              <div className="mb-1 flex items-center gap-1 px-2.5 text-jy-2xs font-medium uppercase tracking-wider text-jy-text-muted">
                <ChevronDown size={11} aria-hidden />
                {group.label}
              </div>
            )}
            {collapsed && <div className="mx-2 mb-2 border-t border-jy-border" aria-hidden />}
            <div className="flex flex-col gap-0.5">
              {group.items.map(item => (
                <NavButton key={item.id} item={item} active={currentId === item.id}
                  collapsed={collapsed} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer: settings + collapse toggle */}
      <div className="shrink-0 border-t border-jy-border p-2">
        <NavButton item={SETTINGS_ITEM} active={currentId === SETTINGS_ITEM.id}
          collapsed={collapsed} onNavigate={onNavigate} />
        <div className={`mt-1 flex ${collapsed ? 'justify-center' : 'justify-end'}`}>
          <IconButton
            label={collapsed ? '展开导航' : '折叠导航'}
            icon={collapsed ? PanelLeftOpen : PanelLeftClose}
            size="sm"
            onClick={onToggleCollapsed}
            data-testid="nav-collapse-toggle"
          />
        </div>
      </div>
    </aside>
  );
}
