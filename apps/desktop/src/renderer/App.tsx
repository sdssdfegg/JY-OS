import * as React from 'react';
import { Sidebar } from './components/shell/Sidebar';
import { Toolbar } from './components/shell/Toolbar';
import { ContextPanel } from './components/shell/ContextPanel';
import { ModuleHost } from './components/shell/ModuleHost';
import { usePreferences } from './state/preferences';
import { findNavItem, findGroupLabel } from './state/navigation';
import { CanvasSelectionContext, EMPTY_AGENT_CONTEXT } from './canvas/selection-context';
import type { AgentContext } from './contract/contracts';

const INITIAL = 'workbench';

export function App() {
  const { theme, setTheme, applyTheme, navCollapsed, setNavCollapsed, contextOpen, setContextOpen } = usePreferences();
  const [currentId, setCurrentId] = React.useState(INITIAL);
  const [agentContext, setAgentContext] = React.useState<AgentContext>(EMPTY_AGENT_CONTEXT);

  // Apply persisted theme before first paint.
  React.useEffect(() => { applyTheme(theme); }, [applyTheme, theme]);

  const current = findNavItem(currentId);
  const groupLabel = findGroupLabel(currentId);
  const navigate = (id: string) => {
    if (!findNavItem(id)) return;
    setCurrentId(id);
  };

  return (
    <CanvasSelectionContext.Provider value={{ context: agentContext, setContext: setAgentContext }}>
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
            <ModuleHost moduleId={currentId} onNavigate={navigate} />
          </main>
        </div>

        {contextOpen && <ContextPanel current={current} />}
      </div>
    </CanvasSelectionContext.Provider>
  );
}
