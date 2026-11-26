/** Gallery sections for foundations: color tokens, typography, spacing/radius/shadow/icons. */
import { Badge } from '../ui/primitives';
import { Layers, Sparkles, Folder, Settings2, Search, Plus } from 'lucide-react';

export function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-b border-jy-border py-7">
      <h2 className="text-lg font-semibold text-jy-text">{title}</h2>
      {description ? <p className="mt-1 text-sm text-jy-text-secondary">{description}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

const swatches = [
  ['--jy-bg', '页面背景'], ['--jy-surface', '表面'], ['--jy-surface-2', '表面 2'], ['--jy-surface-3', '表面 3'],
  ['--jy-border', '边框'], ['--jy-border-strong', '强边框'], ['--jy-text', '主文本'], ['--jy-text-secondary', '次文本'],
  ['--jy-text-muted', '弱文本'], ['--jy-brand-500', '品牌主色'], ['--jy-brand-50', '选中底'], ['--jy-success', '成功'],
  ['--jy-warning', '警告'], ['--jy-danger', '错误'], ['--jy-info', '信息']
] as const;

export function ColorSection() {
  return (
    <Section id="color" title="色彩 Token" description="所有颜色来自语义 Token；浅/深主题为成套值，切换主题时组件无需改动。">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {swatches.map(([token, label]) => (
          <div key={token} className="rounded-jy-md border border-jy-border bg-jy-surface p-2">
            <div className="h-10 rounded-jy-sm border border-jy-border" style={{ background: `var(${token})` }} />
            <p className="mt-2 text-xs font-medium text-jy-text">{label}</p>
            <p className="text-jy-2xs text-jy-text-muted">{token}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Badge tone="neutral">中性</Badge><Badge tone="brand">品牌</Badge><Badge tone="success">成功</Badge><Badge tone="warning">警告</Badge><Badge tone="danger">危险</Badge>
      </div>
    </Section>
  );
}

export function TypographySection() {
  return (
    <Section id="type" title="字体与排版" description="系统字体栈（含中文 fallback）；数字使用 tabular-nums。">
      <div className="space-y-2 rounded-jy-md border border-jy-border bg-jy-surface p-4">
        <p className="text-2xl font-semibold text-jy-text">页面标题 24</p>
        <p className="text-lg font-semibold text-jy-text">区块标题 18</p>
        <p className="text-base font-medium text-jy-text">正文强调 16</p>
        <p className="text-sm text-jy-text">正文 14 — JY-OS 专业创作工作站，排版层级清晰。</p>
        <p className="text-xs text-jy-text-muted">辅助文本 12 — 更轻的说明与占位。</p>
        <p className="jy-num text-sm text-jy-text">数字 1,280 × 720 · 98.5% · 04:32</p>
      </div>
    </Section>
  );
}

export function ScaleSection() {
  const spaces = [4, 8, 12, 16, 20, 24, 32];
  return (
    <Section id="scale" title="间距 · 圆角 · 边框 · 阴影 · 图标" description="工具感密度：小圆角、1px 边框、克制阴影。">
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-medium text-jy-text-secondary">间距尺度 (px)</p>
          <div className="flex flex-wrap items-end gap-3">
            {spaces.map(s => <div key={s} className="flex flex-col items-center gap-1"><div className="bg-jy-brand" style={{ width: s, height: 20 }} /><span className="jy-num text-jy-2xs text-jy-text-muted">{s}</span></div>)}
          </div>
          <p className="mb-2 mt-5 text-xs font-medium text-jy-text-secondary">圆角</p>
          <div className="flex gap-3">
            <div className="size-12 border border-jy-border bg-jy-surface-2 rounded-jy-sm flex items-center justify-center text-jy-2xs text-jy-text-muted">sm</div>
            <div className="size-12 border border-jy-border bg-jy-surface-2 rounded-jy-md flex items-center justify-center text-jy-2xs text-jy-text-muted">md</div>
            <div className="size-12 border border-jy-border bg-jy-surface-2 rounded-jy-lg flex items-center justify-center text-jy-2xs text-jy-text-muted">lg</div>
          </div>
          <p className="mb-2 mt-5 text-xs font-medium text-jy-text-secondary">阴影</p>
          <div className="flex gap-4">
            <div className="h-12 w-20 rounded-jy-md border border-jy-border bg-jy-surface shadow-jy-1 flex items-center justify-center text-jy-2xs text-jy-text-muted">shadow 1</div>
            <div className="h-12 w-20 rounded-jy-md border border-jy-border bg-jy-surface shadow-jy-2 flex items-center justify-center text-jy-2xs text-jy-text-muted">shadow 2</div>
            <div className="h-12 w-20 rounded-jy-md border border-jy-border bg-jy-surface shadow-jy-3 flex items-center justify-center text-jy-2xs text-jy-text-muted">shadow 3</div>
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-medium text-jy-text-secondary">图标（lucide，统一线性）</p>
          <div className="flex flex-wrap items-center gap-4 rounded-jy-md border border-jy-border bg-jy-surface p-4 text-jy-text-secondary">
            {[Layers, Sparkles, Folder, Settings2, Search, Plus].map((Icon, i) => <Icon key={i} size={i % 2 ? 18 : 20} aria-hidden />)}
          </div>
          <p className="mb-2 mt-5 text-xs font-medium text-jy-text-secondary">控件高度</p>
          <div className="flex items-center gap-3">
            <div className="h-7 w-24 rounded-jy-md border border-jy-border bg-jy-surface-2 text-xs flex items-center justify-center text-jy-text-muted">sm 28</div>
            <div className="h-8 w-24 rounded-jy-md border border-jy-border bg-jy-surface-2 text-xs flex items-center justify-center text-jy-text-muted">md 32</div>
            <div className="h-9 w-24 rounded-jy-md border border-jy-border bg-jy-surface-2 text-xs flex items-center justify-center text-jy-text-muted">lg 36</div>
          </div>
        </div>
      </div>
    </Section>
  );
}
