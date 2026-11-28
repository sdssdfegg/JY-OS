import * as React from 'react';
import { Sidebar } from './components/shell/Sidebar';
import { Toolbar } from './components/shell/Toolbar';
import { ContextPanel } from './components/shell/ContextPanel';
import { WorkbenchPage } from './pages/WorkbenchPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { usePreferences } from './state/preferences';
import { findNavItem, findGroupLabel } from './state/navigation';
import type { NavItem } from './types/navigation';

const INITIAL = 'workbench';

export function App() {
  const { theme, setTheme, applyTheme, navCollapsed, setNavCollapsed, contextOpen, setContextOpen } = usePreferences();
  const [currentId, setCurrentId] = React.useState(INITIAL);

  // Apply persisted theme before first paint.
  React.useEffect(() => { applyTheme(theme); }, [applyTheme, theme]);

  const current = findNavItem(currentId);
  // Breadcrumb group is resolved from NAV_GROUPS, never hardcoded per page id.
  const groupLabel = findGroupLabel(currentId);
  const navigate = (id: string) => {
    if (!findNavItem(id)) return;
    setCurrentId(id);
  };

  return (
    <div data-app00-ready="mounted" data-testid="workbench-shell"
      className="flex h-screen w-screen overflow-hidden bg-jy-bg text-jy-text font-jy-sans">
      <Sidebar currentId={currentId} onNavigate={navigate}
        collapsed={navCollapsed} onToggleCollapsed={() => setNavCollapsed(!navCollapsed)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Toolbar title={current?.label ?? 'JY-OS'} groupLabel={groupLabel}
          theme={theme}
          onToggleTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          contextOpen={contextOpen} onToggleContext={() => setContextOpen(!contextOpen)} />

        <main data-testid="main-area" className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          {current?.kind === 'workbench'
            ? <WorkbenchPage onNavigate={navigate} />
            : current ? <PlaceholderPage item={current as NavItem} /> : null}
        </main>
      </div>

      {contextOpen && <ContextPanel current={current} />}
    </div>
  );
}
