/** JY-OS feedback components: Toast (minimal, token-driven), Progress, Skeleton, Empty/Error. */
import * as React from 'react';
import { AlertCircle, Inbox } from 'lucide-react';
import { Button } from './primitives';

export type ToastTone = 'success' | 'error' | 'info' | 'warning';
// R1-01: text uses AA-safe text-foreground tokens; border keeps the graphic color token.
const toastTone: Record<ToastTone, string> = {
  success: 'text-jy-success-text border-jy-success',
  error: 'text-jy-danger-text border-jy-danger',
  info: 'text-jy-info-text border-jy-info',
  warning: 'text-jy-warning-text border-jy-warning'
};
export interface ToastItem { id: number; tone: ToastTone; title: string; detail?: string }
export function ToastStack({ items, onDismiss }: { items: ToastItem[]; onDismiss: (id: number) => void }) {
  return (
    <div className="fixed bottom-4 right-4 z-jy-toast flex w-80 flex-col gap-2" aria-live="polite">
      {items.map(t => (
        <div key={t.id} role="status" className={`rounded-jy-md border-l-4 border border-jy-border bg-jy-surface px-3 py-2 shadow-jy-2 ${toastTone[t.tone]}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-jy-text">{t.title}</p>
              {t.detail ? <p className="mt-0.5 text-xs text-jy-text-secondary">{t.detail}</p> : null}
            </div>
            <button type="button" aria-label="关闭提示" onClick={() => onDismiss(t.id)} className="text-jy-text-muted hover:text-jy-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jy-focus-ring">×</button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Progress({ value, label }: { value: number; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="flex flex-col gap-1">
      {label ? <div className="flex justify-between text-xs text-jy-text-secondary"><span>{label}</span><span className="jy-num">{v}%</span></div> : null}
      <div role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-full overflow-hidden rounded-jy-pill bg-jy-surface-3">
        <div className="h-full rounded-jy-pill bg-jy-brand transition-[width] duration-[180ms]" style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="flex flex-col gap-2" aria-hidden>
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className={`h-3 rounded-jy-sm bg-jy-surface-3 animate-pulse ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />
      ))}
    </div>
  );
}

export function EmptyState({ title, detail, action }: { title: string; detail: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-jy-md border border-dashed border-jy-border bg-jy-surface px-4 py-8 text-center">
      <Inbox size={24} className="text-jy-text-muted" aria-hidden />
      <p className="text-sm font-medium text-jy-text">{title}</p>
      <p className="text-xs text-jy-text-muted">{detail}</p>
      {action}
    </div>
  );
}

export function ErrorState({ title, detail, onRetry }: { title: string; detail: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-jy-md border border-jy-danger bg-jy-surface px-4 py-8 text-center">
      <AlertCircle size={24} className="text-jy-danger" aria-hidden />
      <p className="text-sm font-medium text-jy-text">{title}</p>
      <p className="text-xs text-jy-text-secondary">{detail}</p>
      {onRetry ? <Button size="sm" variant="secondary" onClick={onRetry}>重试</Button> : null}
    </div>
  );
}
