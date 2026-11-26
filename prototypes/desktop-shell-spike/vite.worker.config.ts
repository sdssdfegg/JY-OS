import { defineConfig } from 'vite';

// Utility process worker build. Emits .cjs consumed by utilityProcess.fork().
export default defineConfig({
  build: {
    lib: {
      entry: 'src/main/task-worker.ts',
      formats: ['cjs'],
      fileName: () => 'task-worker.cjs'
    }
  }
});
