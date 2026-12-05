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
// PHASE-1 fixed business channels
export const IPC_DB_HEALTH = 'jyos:db:health' as const;
export const IPC_DB_REPO = 'jyos:db:repo' as const;
export const IPC_ASSET_WRITE = 'jyos:asset:write' as const;
export const IPC_ASSET_READ = 'jyos:asset:read' as const;

export interface PingResult {
  ok: boolean;
  echo: string;
  platform: string;
}

export interface OpenCanvasExperienceResult {
  ok: boolean;
  reason?: string;
}

/** PHASE-1 business IPC results (fixed methods only; no generic invoke). */
export interface DbHealthResult { ok: boolean; schemaVersion?: number; reason?: string }
export interface RepoCallResult { ok: boolean; result?: unknown; reason?: string }
export interface AssetWriteResult { ok: boolean; fileRef?: string; hash?: string; size?: number; reason?: string }
export interface AssetReadResult { ok: boolean; bytes?: number[]; reason?: string }

/** The ONLY API injected into window.jyosDesktop by preload. */
export interface DesktopApi {
  ping: () => Promise<PingResult>;
  openCanvasExperience: () => Promise<OpenCanvasExperienceResult>;
  dbHealth: () => Promise<DbHealthResult>;
  repoCall: (req: { method: string; args?: unknown[] }) => Promise<RepoCallResult>;
  assetWrite: (req: { bytes: number[]; ext?: string }) => Promise<AssetWriteResult>;
  assetRead: (req: { fileRef: string }) => Promise<AssetReadResult>;
}
