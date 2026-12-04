import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * UI-04-DESKTOP-EXPERIENCE-01: standalone static build of the existing Canvas
 * technical spike for loading inside the official Electron desktop shell.
 *
 * This does NOT change the prototype's own dev/test/build entry — it is an extra
 * output consumed only by the desktop "Canvas 技术体验" window. The output is a
 * plain local static bundle (relative asset paths, no dev server, no network).
 *
 * Location: apps/desktop/canvas-experience/ (generated at launch time, not committed).
 */
const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "connect-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'"
].join('; ');

const experienceHtmlPlugin = {
  name: 'jyos-canvas-experience-html',
  apply: 'build' as const,
  transformIndexHtml(html: string) {
    const meta = `<meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />`;
    // The bundle is a self-contained IIFE; a classic deferred script avoids both
    // file:// module CORS and running before #root exists (module scripts defer by default).
    const classic = html.replace(/<script type="module" crossorigin /g, '<script defer ');
    return classic.replace(/<head[^>]*>/i, (match) => `${match}\n    ${meta}`);
  }
};

export default defineConfig({
  base: './',
  plugins: [react(), experienceHtmlPlugin],
  build: {
    outDir: '../../apps/desktop/canvas-experience',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      // Single self-contained entry keeps file:// / custom-protocol loading simple.
      output: { format: 'iife', manualChunks: undefined }
    }
  }
});
