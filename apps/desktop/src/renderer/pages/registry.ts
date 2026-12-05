import { CanvasExperiencePage } from './CanvasExperiencePage';
import { CanvasPage } from './CanvasPage';
import { PlaceholderPage } from './PlaceholderPage';
import { WorkbenchPage } from './WorkbenchPage';
import type { PageRegistry } from '../state/pageResolver';

/**
 * Explicit static page registrations. New modules add metadata to the module
 * registry and a pageKey/component entry here; no shell-level switch is needed.
 */
export const PAGE_REGISTRY = {
  workbench: WorkbenchPage,
  placeholder: PlaceholderPage,
  'canvas-experience': CanvasExperiencePage,
  canvas: CanvasPage
} satisfies PageRegistry;
