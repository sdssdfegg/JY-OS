/**
 * Backward-compatible navigation facade.
 * Canonical metadata lives only in moduleRegistry.ts; these exports are
 * derived projections for existing Sidebar, Toolbar and Workbench consumers.
 */
export {
  ALL_ITEMS,
  BREADCRUMB_ROOT,
  findGroupLabel,
  findModule,
  findModuleById,
  findNavItem,
  MODULE_DEFINITIONS,
  MODULE_GROUP_DEFINITIONS,
  MODULE_REGISTRY_ISSUES,
  MODULES,
  NAV_GROUPS,
  SETTINGS_GROUP_LABEL,
  SETTINGS_ITEM,
  WORKBENCH_ENTRY_GROUPS,
  buildModuleRegistry
} from './moduleRegistry';

export type { ModuleDefinition, ModuleId, ModuleGroupDefinition } from './moduleRegistry';
