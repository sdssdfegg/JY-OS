/**
 * B0 Agent popover: opens from the top toolbar, closes on outside click/Esc,
 * and shows the CURRENT canvas selection as read-only mock context.
 * Mock only — no real model/API/channel execution.
 */
import * as React from 'react';
import { Bot, X, Send } from 'lucide-react';
import { Button, IconButton, Badge } from '../components/ui/primitives';
import type { AgentContext, CommandExecutor, AgentReply } from '../contract/contracts';
import { MOCK_BADGE } from '../data/mock/fixtures';

interface Props {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  context: AgentContext;
  executor: CommandExecutor;
}

export function AgentPopover({ open, onToggle, onClose, context, executor }: Props) {
  const [input, setInput] = React.useState('');
  const [messages, setMessages] = React.useState<Array<{ role: 'user' | 'agent'; text: string }>>([]);
  const [busy, setBusy] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onOutside);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('mousedown', onOutside); };
  }, [open, onClose]);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setBusy(true);
    setInput('');
    setMessages(m => [...m, { role: 'user', text }]);
    try {
      const reply: AgentReply = await executor.agentChat({ message: text, context });
      setMessages(m => [...m, { role: 'agent', text: reply.text }]);
    } catch {
      setMessages(m => [...m, { role: 'agent', text: '示例回复失败（Mock）。' }]);
    } finally { setBusy(false); }
  };

  return (
    <div ref={rootRef} className="relative" data-testid="agent-popover-root">
      <IconButton label={open ? '收起 Agent 面板' : '打开 Agent 面板'} icon={Bot}
        onClick={onToggle} data-testid="agent-toggle" />
      {open && (
        <div data-testid="agent-panel"
          className="absolute right-0 top-11 z-50 flex w-80 flex-col rounded-jy-lg border border-jy-border bg-jy-surface shadow-jy-3">
          <div className="flex items-center justify-between border-b border-jy-border px-3 py-2">
            <div className="flex items-center gap-2">
              <Bot size={15} className="text-jy-brand-strong" aria-hidden />
              <span className="text-sm font-medium text-jy-text">Agent</span>
              <Badge tone="neutral">{MOCK_BADGE}</Badge>
            </div>
            <IconButton label="收起 Agent 面板" icon={X} size="sm" onClick={onClose} data-testid="agent-close" />
          </div>
          {/* Read-only canvas context */}
          <div data-testid="agent-context" className="mx-3 mt-2 rounded-jy-md border border-jy-border bg-jy-surface-2 px-2.5 py-2 text-2xs text-jy-text-secondary">
            <div className="font-medium text-jy-text">当前画布上下文（只读）</div>
            <div data-testid="agent-context-selection" className="mt-1">
              {context.selectedTitle ? `选中素材：${context.selectedTitle}` : '未选中素材'}
            </div>
            <div className="mt-0.5">
              模型/渠道：{context.selectionSnapshot
                ? `${context.selectionSnapshot.modelId} / ${context.selectionSnapshot.channelId}（示例）`
                : '未选择（示例）'}
            </div>
            <div className="mt-1 text-jy-text-muted">Agent 不会自动修改模型或渠道；本面板为 Mock。</div>
          </div>
          <div data-testid="agent-messages" className="min-h-24 max-h-56 flex-1 space-y-2 overflow-y-auto px-3 py-2">
            {messages.length === 0 && <p className="text-xs text-jy-text-muted">输入一句话，查看 Mock Agent 的脚本化回复。</p>}
            {messages.map((m, i) => (
              <div key={i} data-testid={`agent-message-${i}`}
                className={['rounded-jy-md px-2.5 py-1.5 text-xs', m.role === 'user' ? 'bg-jy-brand-soft text-jy-text' : 'bg-jy-surface-2 text-jy-text-secondary'].join(' ')}>
                <span className="mr-1 font-medium">{m.role === 'user' ? '你' : 'Agent(Mock)'}</span>{m.text}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 border-t border-jy-border p-2">
            <input data-testid="agent-input" value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); send(); } }}
              placeholder="输入 Mock 指令…"
              className="h-9 min-w-0 flex-1 rounded-jy-md border border-jy-border bg-jy-surface px-2.5 text-xs text-jy-text outline-none focus:border-jy-brand" />
            <Button variant="primary" size="sm" icon={Send} loading={busy} onClick={send} data-testid="agent-send">发送</Button>
          </div>
        </div>
      )}
    </div>
  );
}
