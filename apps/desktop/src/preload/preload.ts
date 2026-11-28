import { contextBridge, ipcRenderer } from 'electron';
import { IPC_PING, type DesktopApi } from '../shared/contracts';

/**
 * Sandboxed preload (contextIsolation + sandbox).
 * Exposes exactly one typed method via contextBridge. Raw ipcRenderer, Node APIs,
 * and generic invoke(channel) are NEVER exposed to the renderer.
 */
const api: DesktopApi = {
  ping: () => ipcRenderer.invoke(IPC_PING)
};

contextBridge.exposeInMainWorld('jyosDesktop', api);
