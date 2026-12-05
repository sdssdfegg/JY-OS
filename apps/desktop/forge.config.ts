import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerZIP } from '@electron-forge/maker-zip';
import { VitePlugin } from '@electron-forge/plugin-vite';

/**
 * APP-00 official Electron application config.
 * Forge 8 (ESM-only) + Vite plugin; dev/prod separation reused from WP-01 verified baseline.
 * PHASE-1 adds the single-writer DB worker as a separate main-target build entry.
 */
const config: ForgeConfig = {
  outDir: 'out-ui01',
  packagerConfig: {
    asar: true,
    name: 'JYOS-Desktop',
    ignore: [
      /^\/out(-.*)?$/, /^\/out(-.*)?\//,
      /^\/src(\/|$)/,
      /^\/\.npmrc$/, /^\/README\.md$/, /^\/forge\.config\.ts$/,
      /^\/tsconfig\.json$/, /^\/vite\..*\.config\.ts$/,
      /^\/pnpm-lock\.yaml/, /^\/pnpm-workspace\.yaml/,
      /^\/evidence(\/|$)/
    ]
  },
  // Optional: use a locally cached, already-verified Electron official zip to avoid
  // network fetch during packaging. Set APP00_ELECTRON_ZIP_DIR when offline; otherwise
  // packager uses its normal verified download path. Version stays at the pinned 45.5.0.
  ...(process.env['APP00_ELECTRON_ZIP_DIR']
    ? { electronZipDir: process.env['APP00_ELECTRON_ZIP_DIR'] }
    : {}),
  rebuildConfig: {},
  makers: [new MakerZIP({}, ['win32'])],
  plugins: [
    new VitePlugin({
      build: [
        { entry: 'src/main/main.ts', config: 'vite.main.config.ts', target: 'main' },
        { entry: 'src/main/worker/db-worker.ts', config: 'vite.main.config.ts', target: 'main' },
        { entry: 'src/preload/preload.ts', config: 'vite.preload.config.ts', target: 'preload' }
      ],
      renderer: [{ name: 'main_window', config: 'vite.renderer.config.ts' }]
    })
  ]
};

export default config;
