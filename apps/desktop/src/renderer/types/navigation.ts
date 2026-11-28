import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Page shown in the center area. */
  kind: 'workbench' | 'placeholder';
  /** Short description used by placeholder pages and context panel. */
  description: string;
  /** Status badge shown on entry cards; undefined means implemented. */
  status?: 'planned';
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}
