import { defineConfig } from 'vite';

// Main process build: Electron must be externalized (Forge official docs).
export default defineConfig({
  build: {
    rollupOptions: {
      external: ['electron']
    }
  }
});
