import { useState } from 'react';
import { ExternalLink, FlaskConical, Info } from 'lucide-react';
import { Badge, Button } from '../components/ui/primitives';
import type { ModulePageProps } from '../types/navigation';

/**
 * UI-04-DESKTOP-EXPERIENCE-01: launch page for the isolated Canvas technical
 * experience window. This page itself is only an entry — the real prototype runs
 * in a separate, security-isolated BrowserWindow loaded from a local static build.
 */
export function CanvasExperiencePage({ module }: ModulePageProps) {
  const [state, setState] = useState<'idle' | 'opening' | 'opened' | 'error'>('idle');
  const [reason, setReason] = useState('');

  const open = async () => {
    if (!window.jyosDesktop?.openCanvasExperience) {
      setState('error');
      setReason('当前桌面环境未提供 Canvas 体验入口，请通过仓库根目录的启动器进入。');
      return;
    }
    setState('opening');
    setReason('');
    try {
      const result = await window.jyosDesktop.openCanvasExperience();
      if (result.ok) {
        setState('opened');
      } else {
        setState('error');
        setReason(result.reason || '无法打开 Canvas 体验窗口。');
      }
    } catch (error) {
      setState('error');
      setReason(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <div data-testid="canvas-experience-page" className="mx-auto w-full max-w-jy-content px-6 py-7">
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-jy-md bg-jy-surface-2 text-jy-text-secondary" aria-hidden>
          <FlaskConical size={18} />
        </span>
        <h2 className="text-xl font-semibold text-jy-text">{module.label}</h2>
        <Badge tone="warning">技术体验原型</Badge>
      </div>

      <div className="mt-6 rounded-jy-lg border border-jy-border bg-jy-surface px-6 py-6">
        <p className="text-sm leading-relaxed text-jy-text-secondary">
          这里提供的是 <span className="font-medium text-jy-text">Canvas 引擎技术验证原型</span>，用于在正式桌面程序中体验现有研究成果。
          点击下面的按钮会在独立窗口打开原型；关闭该窗口后，当前工作台与全部模块状态保持不变。
        </p>

        <div className="mt-4 flex items-start gap-2 rounded-jy-md border border-jy-border bg-jy-surface-2 px-3 py-2.5">
          <Info size={15} className="mt-0.5 shrink-0 text-jy-text-muted" aria-hidden />
          <p className="text-xs leading-relaxed text-jy-text-secondary">
            原型仅供技术体验，可切换三种候选引擎（XYFlow / PixiJS / Hybrid）、四种场景与 100 / 500 / 1000 节点档位，
            体验节点操作、连线、分组、视口、快照恢复与观测面板。它不代表正式 AI 创作功能，也未选择或冻结任何引擎路线。
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button variant="primary" size="lg" icon={ExternalLink} onClick={open} loading={state === 'opening'}
            data-testid="open-canvas-experience">
            打开 Canvas 技术体验
          </Button>
          {state === 'opened' && (
            <span data-testid="canvas-open-status" className="text-xs text-jy-success-text">已在独立窗口打开，可随时返回工作台。</span>
          )}
          {state === 'error' && (
            <span data-testid="canvas-open-error" className="text-xs text-jy-danger-text">{reason}</span>
          )}
        </div>
      </div>
    </div>
  );
}
