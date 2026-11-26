/** Gallery sections: buttons, forms, navigation & content, feedback. */
import * as React from 'react';
import { Save, Trash2, MoreHorizontal, Settings, Download, Copy, Plus, Check } from 'lucide-react';
import { Button, IconButton, Badge } from '../ui/primitives';
import { Input, Textarea, Field, Checkbox, Switch, SelectField } from '../ui/form';
import { Tabs, Dialog, Menu, Tooltip } from '../ui/overlays';
import { Progress, Skeleton, EmptyState, ErrorState, type ToastItem } from '../ui/feedback';
import { Section } from './Foundations';

export function ButtonSection({ onToast }: { onToast: (tone: ToastItem['tone'], title: string, detail?: string) => void }) {
  return (
    <Section id="buttons" title="按钮" description="主/次/幽灵/危险，三种尺寸，图标按钮与禁用/加载态。">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" icon={Plus} onClick={() => onToast('success', '已创建', '主按钮触发')}>主操作</Button>
        <Button variant="secondary" icon={Save} onClick={() => onToast('info', '已保存')}>次要</Button>
        <Button variant="ghost">幽灵</Button>
        <Button variant="danger" icon={Trash2}>危险</Button>
        <Button disabled>禁用</Button>
        <Button loading>加载中</Button>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <Button size="sm" variant="secondary">小 28</Button>
        <Button size="md" variant="secondary">中 32</Button>
        <Button size="lg" variant="secondary">大 36</Button>
        <span className="mx-1 h-6 w-px bg-jy-border" />
        <IconButton label="设置" icon={Settings} />
        <IconButton label="下载" icon={Download} size="sm" />
        <IconButton label="更多" icon={MoreHorizontal} disabled />
      </div>
    </Section>
  );
}

export function FormSection() {
  const [check, setCheck] = React.useState(true);
  const [sw, setSw] = React.useState(false);
  const [sel, setSel] = React.useState('draft');
  return (
    <Section id="forms" title="表单控件" description="Input / Textarea / Select / Checkbox / Switch，含错误态。">
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col gap-4 rounded-jy-md border border-jy-border bg-jy-surface p-4">
          <Field label="任务名称" hint="输入一个可识别的名称"><Input placeholder="例如：商品主图生成" /></Field>
          <Field label="错误态示例" error="名称不能为空"><Input placeholder="错误边框 + 文案" error /></Field>
          <Field label="描述"><Textarea placeholder="描述目标、约束与输出要求…" /></Field>
          <SelectField label="状态" value={sel} onChange={setSel} options={[
            { value: 'draft', label: '草稿' }, { value: 'running', label: '执行中' }, { value: 'done', label: '已完成' }
          ]} />
        </div>
        <div className="flex flex-col gap-4 rounded-jy-md border border-jy-border bg-jy-surface p-4">
          <p className="text-xs font-medium text-jy-text-secondary">布尔选择</p>
          <Checkbox checked={check} onChange={setCheck} label="保存生成参数到项目" />
          <Switch checked={sw} onChange={setSw} label="启用后台自动重试" />
          <div className="mt-2 flex items-center gap-2 text-xs text-jy-text-muted">
            <Check size={14} aria-hidden /> 当前：保存参数 {check ? '开' : '关'} · 自动重试 {sw ? '开' : '关'} · 状态 {sel}
          </div>
        </div>
      </div>
    </Section>
  );
}

export function NavigationSection({ onToast }: { onToast: (tone: ToastItem['tone'], title: string, detail?: string) => void }) {
  return (
    <Section id="navigation" title="导航与内容组件" description="Tabs / Badge / Card / Tooltip / Dropdown-Menu。">
      <Tabs items={[
        { value: 'overview', label: '概览', content: <p className="text-jy-text-secondary">概览内容区。Tabs 支持 ←→ 键切换，焦点随选中。</p> },
        { value: 'detail', label: '详情', content: <p className="text-jy-text-secondary">详情内容区。切换后焦点保持在 Tab 列表内。</p> },
        { value: 'logs', label: '日志', content: <p className="text-jy-text-secondary">日志内容区。空数据时应显示 Empty 状态。</p> }
      ]} />
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-jy-md border border-jy-border bg-jy-surface p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-jy-text">信息卡片</p>
            <Badge tone="brand">选中</Badge>
          </div>
          <p className="mt-2 text-xs text-jy-text-secondary">用表面层级与边框组织信息，不使用大面积彩色卡片。</p>
        </div>
        <div className="flex flex-wrap items-center gap-4 rounded-jy-md border border-jy-border bg-jy-surface p-4">
          <Tooltip content="复制任务链接"><IconButton label="复制" icon={Copy} /></Tooltip>
          <Menu trigger={<Button variant="secondary" icon={MoreHorizontal}>操作菜单</Button>} items={[
            { label: '重命名', onSelect: () => onToast('info', '重命名') },
            { label: '复制到…', onSelect: () => onToast('info', '已复制') },
            { label: '分隔线占位', disabled: true },
            { label: '删除', danger: true, onSelect: () => onToast('error', '已删除') }
          ]} />
        </div>
      </div>
    </Section>
  );
}

export function FeedbackSection({ addToast }: { addToast: (tone: ToastItem['tone'], title: string, detail?: string) => void }) {
  const [retryKey, setRetryKey] = React.useState(0);
  return (
    <Section id="feedback" title="反馈组件" description="Dialog / Toast / Progress / Skeleton / Empty / Error 状态。">
      <div className="flex flex-wrap items-center gap-3">
        <Dialog
          trigger={<Button variant="primary">打开对话框</Button>}
          title="确认删除任务"
          footer={(close) => <><Button variant="ghost" onClick={close}>取消</Button><Button variant="danger" onClick={() => { addToast('error', '任务已删除'); close(); }}>确认删除</Button></>}
        >
          该操作会移除当前任务及其产出记录。此对话框支持 Escape 关闭，关闭后焦点返回触发按钮。
        </Dialog>
        <Button variant="secondary" onClick={() => addToast('success', '生成完成', '4 张图片已保存到素材库')}>触发成功 Toast</Button>
        <Button variant="secondary" onClick={() => addToast('error', '生成失败', '模型不可用，请重试')}>触发错误 Toast</Button>
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-jy-md border border-jy-border bg-jy-surface p-4"><p className="mb-3 text-xs font-medium text-jy-text-secondary">Progress</p><Progress value={68} label="批处理进度" /></div>
        <div className="rounded-jy-md border border-jy-border bg-jy-surface p-4"><p className="mb-3 text-xs font-medium text-jy-text-secondary">Skeleton（加载中）</p><Skeleton lines={3} /></div>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <EmptyState title="暂无任务" detail="创建第一个生成任务后，这里会显示进度与结果。" action={<Button size="sm" variant="secondary" icon={Plus}>新建任务</Button>} />
        <ErrorState key={retryKey} title="任务执行失败" detail="无法连接到模型服务，请检查网络后重试。" onRetry={() => { setRetryKey(k => k + 1); addToast('info', '已重试'); }} />
      </div>
    </Section>
  );
}
