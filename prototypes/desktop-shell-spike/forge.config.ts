import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerZIP } from '@electron-forge/maker-zip';
import { VitePlugin } from '@electron-forge/plugin-vite';

/**
 * WP-01 spike config — NOT product code.
 * Forge 8 is ESM-only; Vite plugin stable and targets Vite 8 (official release notes).
 * Forge 8 emits main/preload as .cjs (official breaking change).
 */
const config: ForgeConfig = {
  outDir: 'out-r3a-final',
  packagerConfig: {
    asar: true,
    name: 'JYOS-Desktop-Spike',
    // R3-04: package allowlist via ignore denylist — only runtime essentials ship.
    // Verified against final ASAR listing (see evidence-r3/r3-04-package-cleanliness.md).
    ignore: [
      /^\/out(-.*)?$/, /^\/out(-.*)?\//,
      /^\/\.vite-/, /^\/\.tools(\/|$)/,
      /^\/evidence-r[0-9](\/|$)/,
      /^\/node_modules\.broken/,
      /^\/node_modules\/\.vite-temp(\/|$)/,
      /^\/scripts(\/|$)/,
      /^\/src(\/|$)/,
      /^\/\.npmrc$/, /^\/README\.md$/, /^\/forge\.config\.ts$/,
      /^\/tsconfig\.json$/, /^\/vite\..*\.config\.ts$/,
      /^\/pnpm-lock\.yaml/, /^\/pnpm-workspace\.yaml/,
      /^\/perf-raw\.jsonl$/, /^\/selftest-evidence\.jsonl$/,
      /^\/wp01-selftest-evidence\.jsonl$/, /^\/main-boot-diagnostic\.jsonl$/,
      /^\/.*\.flag$/,
      /^\/index\.html$/,
      /^\/[^/]+\.(png|csv|log|md|jsonl)$/,
      /^\/\.vitest-cache(\/|$)/,
      /^\/node_modules\/@vitest(\/|$)/,
      // R3A QA-F13: Vitest runtime caches leaked into production ASAR; exclude all of them.
      /^\/node_modules\/\.vitest-cache(\/|$)/,
      /^\/node_modules\/\.vite\/vitest(\/|$)/
    ]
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
