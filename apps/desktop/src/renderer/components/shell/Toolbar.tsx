import * as React from 'react';
import { IconButton } from '../ui/primitives';
import { Moon, Sun, PanelRightClose, PanelRightOpen } from 'lucide-react';
import type { Theme } from '../../state/preferences';
import { BREADCRUMB_ROOT } from '../../state/navigation';
import { CanvasSelectionContext } from '../../canvas/selection-context';
import { AgentPopover } from '../../canvas/AgentPopover';
import { MockCommandExecutor } from '../../data/mock/executor';

interface ToolbarProps {
  title: string;
  groupLabel?: string;
  theme: Theme;
  onToggleTheme: () => void;
  contextOpen: boolean;
  onToggleContext: () => void;
}

export function Toolbar({ title, groupLabel, theme, onToggleTheme, contextOpen, onToggleContext }: ToolbarProps) {
  const { context } = React.useContext(CanvasSelectionContext);
  const [agentOpen, setAgentOpen] = React.useState(false);
  const agentExecutor = React.useMemo(() => new MockCommandExecutor(), []);
  return (
    <header data-testid="toolbar"
      className="flex h-14 shrink-0 items-center gap-3 border-b border-jy-border bg-jy-surface px-4">
      <div className="min-w-0 flex-1">
        <nav aria-label="面包屑" className="flex items-center gap-1.5 text-jy-2xs text-jy-text-muted">
          <span>{BREADCRUMB_ROOT}</span>
          {groupLabel && <><span aria-hidden>/</span><span data-testid="breadcrumb-group">{groupLabel}</span></>}
          <span aria-hidden>/</span>
        </nav>
        <h1 data-testid="page-title" className="truncate text-sm font-semibold text-jy-text">{title}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <AgentPopover open={agentOpen} onToggle={() => setAgentOpen(v => !v)}
          onClose={() => setAgentOpen(false)} context={context} executor={agentExecutor} />
        <IconButton
          label={theme === 'light' ? '切换到深色主题' : '切换到浅色主题'}
          icon={theme === 'light' ? Moon : Sun}
          size="sm"
          onClick={onToggleTheme}
          data-testid="theme-toggle"
        />
        <IconButton
          label={contextOpen ? '隐藏上下文面板' : '显示上下文面板'}
          icon={contextOpen ? PanelRightClose : PanelRightOpen}
          size="sm"
          onClick={onToggleContext}
          data-testid="context-toggle"
        />
      </div>
    </header>
  );
}
