import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerZIP } from '@electron-forge/maker-zip';
import { VitePlugin } from '@electron-forge/plugin-vite';

/**
 * WP-01 spike config — NOT product code.
 * Forge 8 is ESM-only; Vite plugin stable and targets Vite 8 (official release notes).
 * Forge 8 emits main/preload as .cjs (official breaking change).
 */
const config: ForgeConfig = {
  outDir: 'out-final4',
  packagerConfig: {
    asar: true,
    name: 'JYOS-Desktop-Spike'
  },
  rebuildConfig: {},
  makers: [new MakerZIP({}, ['win32'])],
  plugins: [
    new VitePlugin({
      build: [
        { entry: 'src/main/main.ts', config: 'vite.main.config.ts', target: 'main' },
        { entry: 'src/preload/preload.ts', config: 'vite.preload.config.ts', target: 'preload' },
        { entry: 'src/main/task-worker.ts', config: 'vite.worker.config.ts' }
      ],
      renderer: [{ name: 'main_window', config: 'vite.renderer.config.ts' }]
    })
  ]
};

export default config;
