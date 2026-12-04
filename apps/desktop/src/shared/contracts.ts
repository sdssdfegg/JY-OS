/**
 * APP-00 shared IPC contract.
 * Fixed channels only; typed API exposed to renderer via contextBridge.
 * No generic invoke, no arbitrary channels, no extra capabilities.
 *
 * UI-04-DESKTOP-EXPERIENCE-01 adds exactly one fixed channel for opening the
 * isolated Canvas technical-experience window. It carries no payload and grants
 * no filesystem/shell capability — the main process resolves the local build
 * artifact itself and applies its own allowlist.
 */

export const IPC_PING = 'jyos:ping' as const;
export const IPC_OPEN_CANVAS_EXPERIENCE = 'jyos:open-canvas-experience' as const;

export interface PingResult {
  ok: boolean;
  echo: string;
  platform: string;
}

export interface OpenCanvasExperienceResult {
  ok: boolean;
  reason?: string;
}

/** The ONLY API injected into window.jyosDesktop by preload. */
export interface DesktopApi {
  ping: () => Promise<PingResult>;
  openCanvasExperience: () => Promise<OpenCanvasExperienceResult>;
}
