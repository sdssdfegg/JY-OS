import { defineConfig } from 'vite';

// Main process build. Native modules should be externalized (Forge official docs).
export default defineConfig({
  build: {
    rollupOptions: {
      external: ['electron', 'better-sqlite3']
    }
  }
});
