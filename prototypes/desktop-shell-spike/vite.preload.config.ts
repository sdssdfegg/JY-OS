import { defineConfig } from 'vite';

// Preload build (contextIsolation sandbox). Must not import Node APIs directly here;
// only use Electron's contextBridge + ipcRenderer.
//
// R3A: test-only IPC hooks (safeStorageTest) are compiled OUT by default.
// A dedicated test build sets JYOS_TEST_BUILD=1 to include them; the shipped
// production package never sets it, so no diagnostic IPC is exposed.
export default defineConfig({
  define: {
    __WP01_TEST_HOOKS__: JSON.stringify(process.env['JYOS_TEST_BUILD'] === '1')
  }
});
