import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/tokens.css';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(<App />);
  console.log('[APP00] RENDERER_MOUNTED');
}

// APP-00 Ping API regression: a real, silent IPC roundtrip on startup.
// Result is exposed as a data attribute + console log for verification; no fake UI control.
declare global {
  interface Window {
    jyosDesktop?: {
      ping: () => Promise<{ ok: boolean; echo: string; platform: string }>;
      openCanvasExperience: () => Promise<{ ok: boolean; reason?: string }>;
    };
  }
}
if (window.jyosDesktop?.ping) {
  void window.jyosDesktop.ping().then((r) => {
    document.documentElement.setAttribute('data-ping-result', r.ok ? 'ok' : 'fail');
    console.log('[APP00] PING_RESULT ' + JSON.stringify(r));
  }).catch((e) => {
    document.documentElement.setAttribute('data-ping-result', 'error');
    console.log('[APP00] PING_ERROR ' + String(e));
  });
}
