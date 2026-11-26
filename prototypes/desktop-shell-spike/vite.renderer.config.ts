import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * R3-02: Production CSP for packaged renderer (loaded via file://).
 * HTTP response-header CSP does NOT apply to file:// pages, so a strict meta CSP
 * is injected ONLY into the production build output. Dev server (http://127.0.0.1:5188)
 * relies on main.ts onHeadersReceived CSP (with HMR exceptions) and is untouched.
 */
// R3A: `frame-ancestors` is IGNORED inside a meta CSP (only effective as an HTTP header).
// Including it here would be a false sense of defense, so it is removed.
// Equivalent protection is provided in the main process by will-navigate + will-frame-navigate
// allowlisting (see src/main/main.ts), which blocks unexpected navigations/frames at runtime.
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
  name: 'wp01-production-meta-csp',
  apply: 'build' as const,
  transformIndexHtml(html: string) {
    const meta = `<meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />`;
    return html.replace(/<head[^>]*>/i, (m) => `${m}\n    ${meta}`);
  }
};

export default defineConfig({
  plugins: [react(), prodCspPlugin]
});
