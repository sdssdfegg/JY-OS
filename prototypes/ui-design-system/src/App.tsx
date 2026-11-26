import * as React from 'react';
import { Moon, Sun, Layers3 } from 'lucide-react';
import { IconButton, Badge } from './components/ui/primitives';
import { ToastStack, type ToastItem } from './components/ui/feedback';
import { ColorSection, TypographySection, ScaleSection } from './components/gallery/Foundations';
import { ButtonSection, FormSection, NavigationSection, FeedbackSection } from './components/gallery/Components';
import { ShellSection } from './components/gallery/ShellSection';

export default function App() {
  const [dark, setDark] = React.useState(false);
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const nextId = React.useRef(1);

  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const addToast = React.useCallback((tone: ToastItem['tone'], title: string, detail?: string) => {
    const id = nextId.current++;
    setToasts(prev => [...prev, { id, tone, title, detail }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  }, []);

  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-jy-sticky border-b border-jy-border bg-jy-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-jy-content items-center gap-3 px-5">
          <Layers3 size={20} className="text-jy-brand" aria-hidden />
          <div>
            <h1 className="text-sm font-semibold text-jy-text">JY-OS 设计系统</h1>
            <p className="text-jy-xs text-jy-text-muted">Design System Gallery · v0.1 · 隔离原型</p>
          </div>
          <Badge tone="brand" className="ml-1">UI-00</Badge>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-xs text-jy-text-secondary sm:inline">主题</span>
            <IconButton label={dark ? '切换到浅色主题' : '切换到深色主题'} icon={dark ? Moon : Sun} onClick={() => setDark(d => !d)} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-jy-content px-5 pb-16">
        <div className="border-b border-jy-border py-7">
          <h2 className="text-2xl font-semibold tracking-tight text-jy-text">一套语言，服务于专业创作工作站</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-jy-text-secondary">
            本页展示 JY-OS 的设计 Token 与基础组件。所有视觉值来自单一 Token 来源；浅色与深色为完整成套主题。
            这是设计系统展示样例，不是正式产品页面（UI-01 未放行）。
          </p>
        </div>
        <ColorSection />
        <TypographySection />
        <ScaleSection />
        <ButtonSection onToast={addToast} />
        <FormSection />
        <NavigationSection onToast={addToast} />
        <FeedbackSection addToast={addToast} />
        <ShellSection />
      </main>

      <ToastStack items={toasts} onDismiss={id => setToasts(prev => prev.filter(t => t.id !== id))} />
    </div>
  );
}
