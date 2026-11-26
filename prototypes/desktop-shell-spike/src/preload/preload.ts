import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS, UI_READY_CHANNEL, SAFE_STORAGE_TEST_CHANNEL, type SpikeApi, type TaskProgress } from '../contracts';

// R3A: safeStorage test hook is compiled OUT of the production preload by default.
// Only a dedicated test build (JYOS_TEST_BUILD=1 at build time) exposes it.
declare const __WP01_TEST_HOOKS__: boolean;

/**
 * Sandboxed preload. Only exposes an allowlisted, typed API via contextBridge.
 * No Node APIs, no direct ipcRenderer leaking to renderer.
 */
const api: SpikeApi = {
  notifyUiReady: () => ipcRenderer.invoke(UI_READY_CHANNEL),
  ping: () => ipcRenderer.invoke(IPC_CHANNELS.PING),
  openTextFile: () => ipcRenderer.invoke(IPC_CHANNELS.OPEN_TEXT_FILE),
  runMockTask: (durationMs: number) => ipcRenderer.invoke(IPC_CHANNELS.RUN_MOCK_TASK, { durationMs }),
  cancelMockTask: () => ipcRenderer.invoke(IPC_CHANNELS.CANCEL_MOCK_TASK),
  onTaskProgress: (cb: (p: TaskProgress) => void) => {
    const listener = (_event: unknown, p: TaskProgress) => cb(p);
    ipcRenderer.on('spike:task-progress', listener);
    return () => ipcRenderer.removeListener('spike:task-progress', listener);
  }
};

// Test-only diagnostic hook: present ONLY in dedicated test builds, never in shipped package.
if (typeof __WP01_TEST_HOOKS__ !== 'undefined' && __WP01_TEST_HOOKS__) {
  api.safeStorageTest = () => ipcRenderer.invoke(SAFE_STORAGE_TEST_CHANNEL);
}

contextBridge.exposeInMainWorld('spike', api);
