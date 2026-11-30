import { PAGE_REGISTRY } from '../../pages/registry';
import { ALL_ITEMS } from '../../state/navigation';
import { resolveModulePage } from '../../state/pageResolver';
import type { ModulePageProps } from '../../types/navigation';

interface ModuleHostProps {
  moduleId: string;
  onNavigate: (id: string) => void;
}

function ModuleFallback({ title, message, onNavigate }: {
  title: string;
  message: string;
  onNavigate: (id: string) => void;
}) {
  return (
    <section
      data-testid="module-host-fallback"
      role="status"
      className="mx-auto w-full max-w-jy-content px-6 py-7"
    >
      <div className="rounded-jy-lg border border-dashed border-jy-border bg-jy-surface px-6 py-12 text-center">
        <h2 className="text-base font-semibold text-jy-text">{title}</h2>
        <p className="mt-2 text-sm text-jy-text-secondary">{message}</p>
        <button
          type="button"
          className="mt-4 rounded-jy-md border border-jy-border px-3 py-2 text-sm text-jy-text hover:bg-jy-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jy-focus-ring"
          onClick={() => onNavigate('workbench')}
        >
          返回工作台
        </button>
      </div>
    </section>
  );
}

/** Single host for implemented pages, planned placeholders and safe fallbacks. */
export function ModuleHost({ moduleId, onNavigate }: ModuleHostProps) {
  const resolution = resolveModulePage(moduleId, ALL_ITEMS, PAGE_REGISTRY);

  if (resolution.status === 'unknown-module') {
    return (
      <ModuleFallback
        title="未找到此模块"
        message="当前模块未注册，页面已安全回退。"
        onNavigate={onNavigate}
      />
    );
  }

  if (resolution.status === 'missing-page') {
    return (
      <ModuleFallback
        title={resolution.module.label}
        message="该模块页面尚未注册，页面已安全回退。"
        onNavigate={onNavigate}
      />
    );
  }

  const Page = resolution.component;
  const props: ModulePageProps = { module: resolution.module, onNavigate };
  return <Page {...props} />;
}
