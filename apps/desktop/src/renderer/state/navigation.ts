import {
  LayoutDashboard, PenTool, Image, Video, Shirt, FileText,
  Bot, Blocks, Plug, FolderOpen, Settings
} from 'lucide-react';
import type { NavGroup, NavItem } from '../types/navigation';

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'workspace', label: '工作区',
    items: [
      { id: 'workbench', label: '工作台', icon: LayoutDashboard, kind: 'workbench', description: '创作工作流总览与模块入口。' }
    ]
  },
  {
    id: 'creation', label: '创作工具',
    items: [
      { id: 'canvas', label: 'AI 画布', icon: PenTool, kind: 'placeholder', description: '无限画布与节点式创作。', status: 'planned' },
      { id: 'image', label: '图像生成', icon: Image, kind: 'placeholder', description: '文生图与图像编辑。', status: 'planned' },
      { id: 'video', label: '视频生成', icon: Video, kind: 'placeholder', description: '文生视频与视频编辑。', status: 'planned' },
      { id: 'outfit', label: 'AI 换装', icon: Shirt, kind: 'placeholder', description: '服饰与形象可视化。', status: 'planned' },
      { id: 'detail', label: '详情页创作', icon: FileText, kind: 'placeholder', description: '商品详情页版式生成。', status: 'planned' }
    ]
  },
  {
    id: 'intelligence', label: '智能与扩展',
    items: [
      { id: 'agent', label: 'Agent', icon: Bot, kind: 'placeholder', description: '自主任务执行智能体。', status: 'planned' },
      { id: 'skills', label: 'Skills', icon: Blocks, kind: 'placeholder', description: '可复用技能集合。', status: 'planned' },
      { id: 'mcp', label: 'MCP', icon: Plug, kind: 'placeholder', description: '外部工具接入协议。', status: 'planned' }
    ]
  },
  {
    id: 'resources', label: '资源',
    items: [
      { id: 'assets', label: '资产库', icon: FolderOpen, kind: 'placeholder', description: '统一素材与产物管理。', status: 'planned' }
    ]
  }
];

export const SETTINGS_ITEM: NavItem = {
  id: 'settings', label: '设置', icon: Settings, kind: 'placeholder',
  description: '应用偏好与系统设置。', status: 'planned'
};

export const ALL_ITEMS: NavItem[] = [
  ...NAV_GROUPS.flatMap(g => g.items), SETTINGS_ITEM
];

export function findNavItem(id: string): NavItem | undefined {
  return ALL_ITEMS.find(i => i.id === id);
}

/** Settings lives in the sidebar footer, not in NAV_GROUPS, but still has a breadcrumb group. */
export const SETTINGS_GROUP_LABEL = '系统';

/** Resolve the breadcrumb group by searching NAV_GROUPS dynamically (no id hardcoding). */
export function findGroupLabel(id: string): string | undefined {
  const group = NAV_GROUPS.find(g => g.items.some(item => item.id === id));
  if (group) return group.label;
  if (id === SETTINGS_ITEM.id) return SETTINGS_GROUP_LABEL;
  return undefined;
}

export const BREADCRUMB_ROOT = 'JY-OS';
