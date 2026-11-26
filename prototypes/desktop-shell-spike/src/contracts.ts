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

/**
 * R3A: dependency-injectable safeStorage probe (pure logic, no real credentials).
 * Returns a controlled result; never logs plaintext/ciphertext.
 * Used by main.ts test-only handler and by unit tests for the unavailable branch.
 */
export interface SafeStorageAdapter {
  isEncryptionAvailable(): boolean;
  encryptString(value: string): Buffer;
  decryptString(data: Buffer): string;
}
export function probeSafeStorage(adapter: SafeStorageAdapter, fake = 'wp01-fake-not-a-secret'):
  { available: boolean; roundtrip?: boolean; error?: string } {
  try {
    if (!adapter.isEncryptionAvailable()) return { available: false, roundtrip: false };
    const dec = adapter.decryptString(adapter.encryptString(fake));
    return { available: true, roundtrip: dec === fake };
  } catch (e) {
    return { available: false, error: String(e) };
  }
}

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
  /** Test-only; present only in dedicated test builds, absent from shipped package. */
  safeStorageTest?: () => Promise<{ available: boolean; roundtrip?: boolean; error?: string }>;
  ping: () => Promise<{ ok: true; echo: string; platform: string } | { ok: false; echo: string; platform: string }>;
  openTextFile: () => Promise<{ cancelled: boolean; path?: string; content?: string; error?: string }>;
  runMockTask: (durationMs: number) => Promise<TaskProgress>;
  cancelMockTask: () => Promise<{ accepted: boolean }>;
  onTaskProgress: (cb: (p: TaskProgress) => void) => () => void;
}
