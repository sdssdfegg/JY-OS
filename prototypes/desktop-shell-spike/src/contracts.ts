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

export type TaskState = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled' | 'interrupted';

export interface TaskProgress {
  id: string;
  state: TaskState;
  progress: number;
  message?: string;
}

/** The typed API injected into window.spike by preload. */
export interface SpikeApi {
  ping: () => Promise<{ ok: true; echo: string; platform: string }>;
  openTextFile: () => Promise<{ cancelled: boolean; path?: string; content?: string; error?: string }>;
  runMockTask: (durationMs: number) => Promise<TaskProgress>;
  cancelMockTask: () => Promise<{ accepted: boolean }>;
  onTaskProgress: (cb: (p: TaskProgress) => void) => () => void;
}
