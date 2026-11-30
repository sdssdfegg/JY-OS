import { Construction } from 'lucide-react';
import { Badge } from '../components/ui/primitives';
import type { ModulePageProps } from '../types/navigation';

export function PlaceholderPage({ module }: ModulePageProps) {
  const Icon = module.icon;
  return (
    <div data-testid="placeholder-page" className="mx-auto w-full max-w-jy-content px-6 py-7">
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-jy-md bg-jy-surface-2 text-jy-text-secondary" aria-hidden>
          <Icon size={18} />
        </span>
        <h2 className="text-xl font-semibold text-jy-text">{module.label}</h2>
        <Badge tone="neutral">规划中</Badge>
      </div>

      <div className="mt-6 flex flex-col items-center justify-center rounded-jy-lg border border-dashed border-jy-border bg-jy-surface px-6 py-16 text-center">
        <span className="flex size-11 items-center justify-center rounded-jy-pill bg-jy-surface-2 text-jy-text-muted" aria-hidden>
          <Construction size={20} />
        </span>
        <p data-testid="placeholder-notice" className="mt-4 text-sm font-medium text-jy-text">该模块尚未接入，后续阶段开放。</p>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-jy-text-secondary">{module.description}</p>
      </div>
    </div>
  );
}
