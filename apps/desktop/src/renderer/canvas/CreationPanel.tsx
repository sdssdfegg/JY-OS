/**
 * B0 creation panel visual frame: selected asset, model/channel selection,
 * generation params, task progress and results — all Mock, clearly marked.
 * No business execution; three-entry commands share CommandExecutor declaration.
 */
import * as React from 'react';
import { SlidersHorizontal, History, Sparkles, ListChecks } from 'lucide-react';
import { Badge, Button } from '../components/ui/primitives';
import type {
  CommandExecutor, ModelItem, ChannelItem, ChannelSelectionView, TaskView, ResultView, CanvasNode
} from '../contract/contracts';
import { MOCK_BADGE } from '../data/mock/fixtures';

interface Props {
  executor: CommandExecutor;
  selectedNode?: CanvasNode;
  onSubmitted: (task: TaskView) => void;
  notice?: string;
}

export function CreationPanel({ executor, selectedNode, onSubmitted, notice }: Props) {
  const [models, setModels] = React.useState<ModelItem[]>([]);
  const [channels, setChannels] = React.useState<ChannelItem[]>([]);
  const [modelId, setModelId] = React.useState('');
  const [channelId, setChannelId] = React.useState('');
  const [prompt, setPrompt] = React.useState('');
  const [selectionView, setSelectionView] = React.useState<ChannelSelectionView>();
  const [results, setResults] = React.useState<ResultView[]>([]);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    executor.listModels().then(m => {
      if (!active) return;
      setModels(m);
      const first = m[0]?.id ?? '';
      setModelId(first);
      if (first) executor.listChannels(first).then(c => { if (active) { setChannels(c); setChannelId(c[0]?.id ?? ''); } });
    });
    executor.listResults('task_mock_1').then(r => { if (active) setResults(r); });
    return () => { active = false; };
  }, [executor]);

  const chooseModel = (id: string) => {
    setModelId(id); setChannelId('');
    executor.listChannels(id).then(c => { setChannels(c); setChannelId(c[0]?.id ?? ''); });
  };
  const lockChannel = async () => {
    if (!modelId || !channelId) return;
    setSelectionView(await executor.selectChannel({ modelId, channelId }));
  };
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const task = await executor.submitCreation({ nodeIds: selectedNode ? [selectedNode.id] : [], prompt });
      onSubmitted(task);
      setResults(await executor.listResults(task.taskId));
    } finally { setBusy(false); }
  };

  return (
    <aside data-testid="creation-panel"
      className="flex h-full w-80 shrink-0 flex-col border-l border-jy-border bg-jy-surface">
      <div className="flex items-center justify-between border-b border-jy-border px-3 py-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={15} className="text-jy-brand-strong" aria-hidden />
          <h2 className="text-sm font-semibold text-jy-text">创作面板</h2>
        </div>
        <Badge tone="neutral">{MOCK_BADGE}</Badge>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3">
        {/* Current selection */}
        <section data-testid="panel-selection" className="rounded-jy-md border border-jy-border bg-jy-surface-2 p-2.5">
          <div className="text-2xs font-medium uppercase tracking-wider text-jy-text-muted">当前选中</div>
          <div className="mt-1.5 text-xs text-jy-text">
            {selectedNode ? `${selectedNode.title}（${selectedNode.id}）` : '未选中素材'}
          </div>
        </section>

        {/* Model + channel (two-step, mock) */}
        <section data-testid="panel-model-channel" className="space-y-2">
          <div className="flex items-center gap-1 text-2xs font-medium uppercase tracking-wider text-jy-text-muted">
            <Sparkles size={12} /> 模型与渠道（示例）
          </div>
          <label className="block text-xs text-jy-text-secondary">模型
            <select data-testid="model-select" value={modelId} onChange={e => chooseModel(e.target.value)}
              className="mt-1 h-9 w-full rounded-jy-md border border-jy-border bg-jy-surface px-2 text-xs text-jy-text">
              {models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </label>
          <label className="block text-xs text-jy-text-secondary">渠道
            <select data-testid="channel-select" value={channelId} onChange={e => setChannelId(e.target.value)}
              className="mt-1 h-9 w-full rounded-jy-md border border-jy-border bg-jy-surface px-2 text-xs text-jy-text">
              {channels.map(c => <option key={c.id} value={c.id}>{c.label}（{c.type}）</option>)}
            </select>
          </label>
          <Button variant="secondary" size="sm" onClick={lockChannel} data-testid="lock-channel" className="w-full">
            锁定当前选择（Mock）
          </Button>
          {selectionView && (
            <div data-testid="selection-snapshot" className="rounded-jy-sm bg-jy-surface-2 px-2 py-1.5 text-2xs text-jy-text-secondary">
              已锁定示例选择：{selectionView.modelId} / {selectionView.channelId} · locked（非真实渠道）
            </div>
          )}
        </section>

        {/* Params + submit */}
        <section className="space-y-2">
          <div className="text-2xs font-medium uppercase tracking-wider text-jy-text-muted">生成参数（示例）</div>
          <textarea data-testid="creation-prompt" value={prompt} onChange={e => setPrompt(e.target.value)}
            rows={2} placeholder="输入示例提示词…"
            className="w-full resize-none rounded-jy-md border border-jy-border bg-jy-surface px-2.5 py-2 text-xs text-jy-text outline-none focus:border-jy-brand" />
          <Button variant="primary" size="sm" onClick={submit} loading={busy} data-testid="submit-creation" className="w-full">
            提交 Mock 创作
          </Button>
          {notice && <p data-testid="task-notice" className="text-2xs text-jy-success-text">{notice}</p>}
        </section>

        {/* Results */}
        <section data-testid="panel-results" className="space-y-2">
          <div className="flex items-center gap-1 text-2xs font-medium uppercase tracking-wider text-jy-text-muted">
            <ListChecks size={12} /> 结果（Mock）
          </div>
          {results.map(r => (
            <div key={r.resultId} data-testid={`result-${r.resultId}`}
              className="flex items-center gap-2 rounded-jy-md border border-jy-border p-1.5">
              {r.preview && <img src={r.preview} alt="" className="h-10 w-14 rounded-jy-sm object-cover" />}
              <div className="min-w-0">
                <div className="truncate text-xs text-jy-text">{r.resultId}</div>
                <div className="text-2xs text-jy-text-secondary">{r.status} · {r.note ?? '示例结果'}</div>
              </div>
            </div>
          ))}
        </section>

        <section className="flex items-center gap-1 text-2xs text-jy-text-muted">
          <History size={12} /> 历史版本入口（B1+ 实现）
        </section>
      </div>
    </aside>
  );
}
