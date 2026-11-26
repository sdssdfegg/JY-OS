import { defineConfig } from 'vite';

// Preload build (contextIsolation sandbox). Must not import Node APIs directly here;
// only use Electron's contextBridge + ipcRenderer.
export default defineConfig({});
