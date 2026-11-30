import type { ComponentType } from 'react';
import type { ModulePageProps, NavItem, PageKey } from '../types/navigation';

export type PageRegistry = Partial<Record<PageKey, ComponentType<ModulePageProps>>>;

export type PageResolution =
  | {
      status: 'resolved';
      module: NavItem;
      component: ComponentType<ModulePageProps>;
    }
  | { status: 'missing-page'; module: NavItem }
  | { status: 'unknown-module' };

/**
 * Resolve a module to a registered page without embedding module-specific
 * branches in App or shell components.
 */
export function resolveModulePage(
  moduleId: string,
  modules: readonly NavItem[],
  pages: PageRegistry
): PageResolution {
  const module = modules.find(candidate => candidate.id === moduleId);
  if (!module) return { status: 'unknown-module' };

  const component = pages[module.pageKey];
  if (!component) return { status: 'missing-page', module };

  return { status: 'resolved', module, component };
}
