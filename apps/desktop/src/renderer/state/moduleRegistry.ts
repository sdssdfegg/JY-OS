import {
  LayoutDashboard, PenTool, FlaskConical, Image, Video, Shirt, FileText,
  Bot, Blocks, Plug, FolderOpen, Settings
} from 'lucide-react';
import type { NavGroup, NavItem } from '../types/navigation';

export interface ModuleGroupDefinition {
  readonly id: string;
  readonly label: string;
  readonly workbenchEntry?: {
    readonly title: string;
    readonly hint: string;
  };
}

/**
 * Canonical module metadata.
 * Navigation groups, Settings placement, breadcrumbs and Workbench cards are
 * all derived from these definitions; shell components must not redefine them.
 */
export const MODULE_GROUP_DEFINITIONS = [
  { id: 'workspace', label: '工作区' },
  {
    id: 'creation',
    label: '创作工具',
    workbenchEntry: {
      title: '创作工具',
      hint: '从想法到可交付内容的创作链路'
    }
  },
  {
    id: 'intelligence',
    label: '智能与扩展',
    workbenchEntry: {
      title: '智能能力',
      hint: '扩展与自动化工作流'
    }
  },
  { id: 'resources', label: '资源' }
] as const satisfies readonly ModuleGroupDefinition[];

export const MODULE_DEFINITIONS = [
  {
    id: 'workbench',
    label: '工作台',
    icon: LayoutDashboard,
    description: '创作工作流总览与模块入口。',
    pageKey: 'workbench',
    navigation: { kind: 'group', groupId: 'workspace' }
  },
  {
    id: 'canvas',
    label: 'AI 画布',
    icon: PenTool,
    description: '无限画布与节点式创作。',
    pageKey: 'placeholder',
    navigation: { kind: 'group', groupId: 'creation' },
    status: 'planned'
  },
  {
    id: 'canvas-experience',
    label: 'Canvas 技术体验',
    icon: FlaskConical,
    description: '技术体验原型：在独立窗口体验三种候选画布引擎。',
    pageKey: 'canvas-experience',
    navigation: { kind: 'group', groupId: 'creation' }
  },
  {
    id: 'image',
    label: '图像生成',
    icon: Image,
    description: '文生图与图像编辑。',
    pageKey: 'placeholder',
    navigation: { kind: 'group', groupId: 'creation' },
    status: 'planned'
  },
  {
    id: 'video',
    label: '视频生成',
    icon: Video,
    description: '文生视频与视频编辑。',
    pageKey: 'placeholder',
    navigation: { kind: 'group', groupId: 'creation' },
    status: 'planned'
  },
  {
    id: 'outfit',
    label: 'AI 换装',
    icon: Shirt,
    description: '服饰与形象可视化。',
    pageKey: 'placeholder',
    navigation: { kind: 'group', groupId: 'creation' },
    status: 'planned'
  },
  {
    id: 'detail',
    label: '详情页创作',
    icon: FileText,
    description: '商品详情页版式生成。',
    pageKey: 'placeholder',
    navigation: { kind: 'group', groupId: 'creation' },
    status: 'planned'
  },
  {
    id: 'agent',
    label: 'Agent',
    icon: Bot,
    description: '自主任务执行智能体。',
    pageKey: 'placeholder',
    navigation: { kind: 'group', groupId: 'intelligence' },
    status: 'planned'
  },
  {
    id: 'skills',
    label: 'Skills',
    icon: Blocks,
    description: '可复用技能集合。',
    pageKey: 'placeholder',
    navigation: { kind: 'group', groupId: 'intelligence' },
    status: 'planned'
  },
  {
    id: 'mcp',
    label: 'MCP',
    icon: Plug,
    description: '外部工具接入协议。',
    pageKey: 'placeholder',
    navigation: { kind: 'group', groupId: 'intelligence' },
    status: 'planned'
  },
  {
    id: 'assets',
    label: '资产库',
    icon: FolderOpen,
    description: '统一素材与产物管理。',
    pageKey: 'placeholder',
    navigation: { kind: 'group', groupId: 'resources' },
    status: 'planned'
  },
  {
    id: 'settings',
    label: '设置',
    icon: Settings,
    description: '应用偏好与系统设置。',
    pageKey: 'placeholder',
    navigation: { kind: 'settings', breadcrumbGroup: '系统' },
    status: 'planned'
  }
] as const satisfies readonly NavItem[];

export type ModuleId = typeof MODULE_DEFINITIONS[number]['id'];
export type ModuleDefinition = typeof MODULE_DEFINITIONS[number];

export interface ModuleRegistrySnapshot {
  modules: NavItem[];
  groups: NavGroup[];
  settingsItem?: NavItem;
  modulesById: Map<string, NavItem>;
  issues: string[];
}

/**
 * Build a deterministic registry. The first duplicate wins so runtime lookup
 * remains predictable; every malformed registration is also reported in issues
 * and is expected to fail the dedicated verification suite.
 */
export function buildModuleRegistry(
  definitions: readonly NavItem[],
  groupDefinitions: readonly ModuleGroupDefinition[]
): ModuleRegistrySnapshot {
  const issues: string[] = [];
  const modulesById = new Map<string, NavItem>();
  const groupsById = new Map<string, ModuleGroupDefinition>();

  for (const group of groupDefinitions) {
    if (groupsById.has(group.id)) {
      issues.push(`duplicate-group:${group.id}`);
      continue;
    }
    groupsById.set(group.id, group);
  }

  for (const module of definitions) {
    if (modulesById.has(module.id)) {
      issues.push(`duplicate-module:${module.id}`);
      continue;
    }
    modulesById.set(module.id, module);

    if (module.navigation.kind === 'group' && !groupsById.has(module.navigation.groupId)) {
      issues.push(`unknown-group:${module.id}:${module.navigation.groupId}`);
    }
  }

  const modules = [...modulesById.values()];
  const groups: NavGroup[] = [...groupsById.values()].map(group => ({
    id: group.id,
    label: group.label,
    ...(group.workbenchEntry ? { workbenchEntry: group.workbenchEntry } : {}),
    items: modules.filter(module =>
      module.navigation.kind === 'group' && module.navigation.groupId === group.id
    )
  }));

  const settingsModules = modules.filter(module => module.navigation.kind === 'settings');
  if (settingsModules.length > 1) issues.push('multiple-settings-modules');

  return {
    modules,
    groups,
    settingsItem: settingsModules[0],
    modulesById,
    issues
  };
}

const REGISTRY = buildModuleRegistry(MODULE_DEFINITIONS, MODULE_GROUP_DEFINITIONS);

if (!REGISTRY.settingsItem) {
  throw new Error('Module registry configuration error: Settings module is missing.');
}

export const MODULES = REGISTRY.modules;
export const NAV_GROUPS = REGISTRY.groups;
export const ALL_ITEMS = MODULES;
export const SETTINGS_ITEM = REGISTRY.settingsItem;
export const SETTINGS_GROUP_LABEL =
  SETTINGS_ITEM.navigation.kind === 'settings'
    ? SETTINGS_ITEM.navigation.breadcrumbGroup
    : '系统';
export const BREADCRUMB_ROOT = 'JY-OS';
export const MODULE_REGISTRY_ISSUES = REGISTRY.issues;

/** Workbench sections are projections of the same navigation group records. */
export const WORKBENCH_ENTRY_GROUPS = NAV_GROUPS.flatMap(group =>
  group.workbenchEntry
    ? [{
        group,
        title: group.workbenchEntry.title,
        hint: group.workbenchEntry.hint
      }]
    : []
);

export function findModule(id: ModuleId): NavItem | undefined {
  return REGISTRY.modulesById.get(id);
}

export function findModuleById(id: string): NavItem | undefined {
  return REGISTRY.modulesById.get(id);
}

/** Compatibility API retained for existing shell consumers. */
export function findNavItem(id: string): NavItem | undefined {
  return findModuleById(id);
}

export function findGroupLabel(id: string): string | undefined {
  const module = findModuleById(id);
  if (!module) return undefined;

  if (module.navigation.kind === 'settings') {
    return module.navigation.breadcrumbGroup;
  }

  return NAV_GROUPS.find(group => group.id === module.navigation.groupId)?.label;
}
