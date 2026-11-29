import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Production CSP for packaged renderer (file://). HTTP-header CSP does NOT apply to
 * file:// pages, so a strict meta CSP is injected ONLY into the production build.
 * Dev server uses main-process onHeadersReceived CSP (with HMR exceptions).
 * `frame-ancestors` is intentionally omitted from meta CSP (ignored there; enforced
 * by navigation/frame allowlisting in main process).
 */
const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "connect-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'"
].join('; ');

const prodCspPlugin = {
  name: 'jyos-app00-production-meta-csp',
  apply: 'build' as const,
  transformIndexHtml(html: string) {
    const meta = `<meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />`;
    return html.replace(/<head[^>]*>/i, (m) => `${m}\n    ${meta}`);
  }
};

export default defineConfig({
  // UI-00 design system: official Tailwind v4 Vite plugin; tokens.css is the single source.
  server: {
    host: '127.0.0.1',
    port: 5188,
    strictPort: true
  },
  plugins: [react(), tailwindcss(), prodCspPlugin]
});
