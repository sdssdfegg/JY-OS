import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerZIP } from '@electron-forge/maker-zip';
import { VitePlugin } from '@electron-forge/plugin-vite';

/**
 * APP-00 official Electron application config.
 * Forge 8 (ESM-only) + Vite plugin; dev/prod separation reused from WP-01 verified baseline.
 * No test hooks, no utility worker, no diagnostic IPC — those were WP-01 spike-only.
 */
const config: ForgeConfig = {
  outDir: 'out',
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
  // Official Electron 45.5.0 checksum (verified against the locally cached zip).
  // Supplying it avoids @electron/get's live SHASUMS256.txt fetch, so packaging works
  // offline while still verifying the binary's integrity. Version is unchanged.
  download: {
    checksums: {
      'electron-v45.5.0-win32-x64.zip': '20155c8b8aa5b1f575f3757bdf21490e0bac2f19a65a26ce9ba99bcf9f2c69bd'
    }
  },
  rebuildConfig: {},
  makers: [new MakerZIP({}, ['win32'])],
  plugins: [
    new VitePlugin({
      build: [
        { entry: 'src/main/main.ts', config: 'vite.main.config.ts', target: 'main' },
        { entry: 'src/preload/preload.ts', config: 'vite.preload.config.ts', target: 'preload' }
      ],
      renderer: [{ name: 'main_window', config: 'vite.renderer.config.ts' }]
    })
  ]
};

export default config;
