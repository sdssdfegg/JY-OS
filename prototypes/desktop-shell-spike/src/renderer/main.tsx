import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { runSelfTest } from './selftest';

type SpikeWindow = Window & { spike?: Parameters<typeof runSelfTest>[0] & { notifyUiReady?: () => Promise<unknown> } };

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(<App />);
  // R2-01 readiness handshake: confirm React mounted + preload API present.
  const api = (window as SpikeWindow).spike;
  if (api?.notifyUiReady) {
    void api.notifyUiReady().then((r) => console.log('[WP01]' + JSON.stringify({ test: 'UI_READY_ACK', detail: r })));
  } else {
    console.log('[WP01]' + JSON.stringify({ test: 'UI_READY_ACK', ok: false, detail: 'window.spike.notifyUiReady missing' }));
  }
}

if (new URLSearchParams(location.search).get('selftest') === '1') {
  const api = (window as SpikeWindow).spike;
  if (api) void runSelfTest(api);
}

// R2-01/R2-06 packaged UI check: auto-ping and emit structured evidence via console.
if (new URLSearchParams(location.search).get('uicheck') === '1') {
  const api = (window as SpikeWindow).spike;
  if (api?.ping) {
    void api.ping().then((r) => {
      const mounted = !!document.querySelector('[data-ui-ready="mounted"]');
      console.log('[WP01]' + JSON.stringify({
        test: 'PACKAGED_UI_IPC_ROUNDTRIP',
        ok: !!r && r.ok === true && r.echo === 'pong' && r.platform === 'win32' && mounted,
        detail: { response: r, reactMounted: mounted }
      }));
    }).catch((e) => console.log('[WP01]' + JSON.stringify({ test: 'PACKAGED_UI_IPC_ROUNDTRIP', ok: false, detail: String(e) })));
  } else {
    console.log('[WP01]' + JSON.stringify({ test: 'PACKAGED_UI_IPC_ROUNDTRIP', ok: false, detail: 'window.spike.ping missing' }));
  }
}
