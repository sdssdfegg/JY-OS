/**
 * Shared IPC contract — WP-01 spike only.
 * Typed API surface exposed to renderer via contextBridge.
 * All channels are allowlisted; payloads validated with zod in main process.
 */

export const IPC_CHANNELS = {
  PING: 'spike:ping',
  OPEN_TEXT_FILE: 'spike:open-text-file',
  RUN_MOCK_TASK: 'spike:run-mock-task',
  CANCEL_MOCK_TASK: 'spike:cancel-mock-task'
} as const;

/** R2-01 readiness handshake channel (renderer confirms React mounted + API present). */
export const UI_READY_CHANNEL = 'spike:ui-ready';

/** R2-06 safeStorage fake-value capability test channel. */
export const SAFE_STORAGE_TEST_CHANNEL = 'spike:safe-storage-test';

export type TaskState = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled' | 'interrupted';

export interface TaskProgress {
  id: string;
  state: TaskState;
  progress: number;
  message?: string;
}

/** The typed API injected into window.spike by preload. */
export interface SpikeApi {
  notifyUiReady: () => Promise<{ accepted: boolean; elapsed_ms?: number }>;
  safeStorageTest: () => Promise<{ available: boolean; roundtrip?: boolean; error?: string }>;
  ping: () => Promise<{ ok: true; echo: string; platform: string } | { ok: false; echo: string; platform: string }>;
  openTextFile: () => Promise<{ cancelled: boolean; path?: string; content?: string; error?: string }>;
  runMockTask: (durationMs: number) => Promise<TaskProgress>;
  cancelMockTask: () => Promise<{ accepted: boolean }>;
  onTaskProgress: (cb: (p: TaskProgress) => void) => () => void;
}
