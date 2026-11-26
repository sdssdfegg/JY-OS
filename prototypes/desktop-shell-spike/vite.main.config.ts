import { defineConfig } from 'vite';

// Main process build. Native modules should be externalized (Forge official docs).
export default defineConfig({
  // R3A: test-only IPC handlers compiled OUT of production (see main.ts).
  define: {
    __WP01_TEST_HOOKS__: JSON.stringify(process.env['JYOS_TEST_BUILD'] === '1')
  },
  build: {
    rollupOptions: {
      external: ['electron', 'better-sqlite3']
    }
  }
});
