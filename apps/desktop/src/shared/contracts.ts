/**
 * APP-00 shared IPC contract.
 * Single fixed channel; typed API exposed to renderer via contextBridge.
 * No generic invoke, no arbitrary channels, no extra capabilities.
 */

export const IPC_PING = 'jyos:ping' as const;

export interface PingResult {
  ok: boolean;
  echo: string;
  platform: string;
}

/** The ONLY API injected into window.jyosDesktop by preload. */
export interface DesktopApi {
  ping: () => Promise<PingResult>;
}
