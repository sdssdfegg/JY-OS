import { contextBridge, ipcRenderer } from 'electron';
import { IPC_OPEN_CANVAS_EXPERIENCE, IPC_PING, type DesktopApi } from '../shared/contracts';

/**
 * Sandboxed preload (contextIsolation + sandbox).
 * Exposes only fixed typed methods via contextBridge. Raw ipcRenderer, Node APIs,
 * and generic invoke(channel) are NEVER exposed to the renderer.
 *
 * UI-04-DESKTOP-EXPERIENCE-01: adds one fixed no-payload method that asks the main
 * process to open the isolated Canvas technical-experience window.
 */
const api: DesktopApi = {
  ping: () => ipcRenderer.invoke(IPC_PING),
  openCanvasExperience: () => ipcRenderer.invoke(IPC_OPEN_CANVAS_EXPERIENCE)
};

contextBridge.exposeInMainWorld('jyosDesktop', api);
