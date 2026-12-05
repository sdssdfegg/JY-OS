import { defineConfig } from 'vite';

// Main process build: Electron and native modules must be externalized (Forge docs).
export default defineConfig({
  build: {
    rollupOptions: {
      external: ['electron', 'better-sqlite3']
    }
  }
});
