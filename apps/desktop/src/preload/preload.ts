import { contextBridge, ipcRenderer } from 'electron';
import {
  IPC_OPEN_CANVAS_EXPERIENCE, IPC_PING, IPC_DB_HEALTH, IPC_DB_REPO,
  IPC_ASSET_WRITE, IPC_ASSET_READ,
  type DesktopApi
} from '../shared/contracts';

/**
 * Sandboxed preload (contextIsolation + sandbox).
 * Exposes only fixed typed methods via contextBridge. Raw ipcRenderer, Node APIs,
 * and generic invoke(channel) are NEVER exposed to the renderer.
 * PHASE-1 adds fixed business methods; each forwards to one fixed channel.
 */
const api: DesktopApi = {
  ping: () => ipcRenderer.invoke(IPC_PING),
  openCanvasExperience: () => ipcRenderer.invoke(IPC_OPEN_CANVAS_EXPERIENCE),
  dbHealth: () => ipcRenderer.invoke(IPC_DB_HEALTH),
  repoCall: (req) => ipcRenderer.invoke(IPC_DB_REPO, req),
  assetWrite: (req) => ipcRenderer.invoke(IPC_ASSET_WRITE, req),
  assetRead: (req) => ipcRenderer.invoke(IPC_ASSET_READ, req)
};

contextBridge.exposeInMainWorld('jyosDesktop', api);
