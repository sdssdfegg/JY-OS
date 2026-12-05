import type { LucideIcon } from 'lucide-react';

export type PageKey = 'workbench' | 'placeholder' | 'canvas-experience' | 'canvas';

export type ModuleNavigationPlacement =
  | { readonly kind: 'group'; readonly groupId: string }
  | { readonly kind: 'settings'; readonly breadcrumbGroup: string };

export interface NavItem {
  readonly id: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly description: string;
  readonly pageKey: PageKey;
  readonly navigation: ModuleNavigationPlacement;
  /** Omitted only for modules that are already implemented. */
  readonly status?: 'planned';
}

export interface WorkbenchEntryMetadata {
  readonly title: string;
  readonly hint: string;
}

export interface NavGroup {
  readonly id: string;
  readonly label: string;
  readonly items: NavItem[];
  readonly workbenchEntry?: WorkbenchEntryMetadata;
}

export interface ModulePageProps {
  module: NavItem;
  onNavigate: (id: string) => void;
}
