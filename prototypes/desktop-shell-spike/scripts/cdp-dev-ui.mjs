/**
 * R1-02 UI verification via dev mode (packaged Electron 45 forbids remote debugging).
 * Launches `pnpm start` with CDP.flag, connects CDP, clicks IPC Ping, reads UI, screenshots.
 * Uses Node 24 built-in WebSocket + fetch. NOT product code.
 */
import { spawn } from 'node:child_process';
import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PROJ = process.cwd();
const EVID = join(PROJ, 'evidence-r1');
const PORT = 9333;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function log(tag, obj) {
  const line = JSON.stringify({ tag, ...obj, iso: new Date().toISOString() });
  console.log(line);
  appendFileSync(join(EVID, 'r1-02-ui-dev.jsonl'), line + '\n');
}

let seq = 0;
function cdp(ws, method, params = {}) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    const h = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id === id) { ws.removeEventListener('message', h); m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result); }
    };
    ws.addEventListener('message', h);
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evalJs(ws, expression) {
  const r = await cdp(ws, 'Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return r.result?.value;
}

async function waitPage(timeout = 40000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await r.json();
      const page = list.find((x) => x.type === 'page' && x.url !== 'about:blank');
      if (page) return page;
    } catch {}
    await sleep(400);
  }
  return null;
}

(async () => {
  writeFileSync(join(PROJ, 'CDP.flag'), String(PORT));
  writeFileSync(join(PROJ, 'SELFTEST.flag'), '');
  // Launch via electron-forge start so Electron main-process environment is set up correctly.
  const PNPM = 'C:/Users/Windows/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/corepack/shims/pnpm.cmd';
  const child = spawn(`"${PNPM}" start`, [], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env }, shell: true });
  child.stdout.on('data', (d) => process.stdout.write(`[dev] ${d}`));
  child.stderr.on('data', (d) => process.stderr.write(`[dev-err] ${d}`));
  try {
    const page = await waitPage();
    if (!page) { log('T7_ipc_ui_roundtrip', { pass: false, reason: 'CDP page not available' }); throw new Error('no page'); }
    log('cdp_page', { url: page.url });
    const ws = await new Promise((res, rej) => { const w = new WebSocket(page.webSocketDebuggerUrl); w.onopen = () => res(w); w.onerror = rej; });
    await cdp(ws, 'Runtime.enable');
    await cdp(ws, 'Page.enable');
    log('ui_before', { text: await evalJs(ws, 'document.body.innerText') });
    const click = await evalJs(ws, `(() => { const b=Array.from(document.querySelectorAll('button')).find(x=>x.textContent.includes('IPC Ping')); if(!b) return {clicked:false}; b.click(); return {clicked:true,label:b.textContent}; })()`);
    log('ui_click', click);
    await sleep(1000);
    const after = await evalJs(ws, 'document.body.innerText');
    log('ui_after', { text: after });
    const pass = typeof after === 'string' && after.includes('pong') && after.includes('win32');
    log('T7_ipc_ui_roundtrip', { pass, evidence: after?.split('\n').find(l => l.toLowerCase().includes('pong')) || null });
    const shot = await cdp(ws, 'Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(EVID, 'r1-02-ipc-ui.png'), Buffer.from(shot.data, 'base64'));
    log('screenshot', { path: join(EVID, 'r1-02-ipc-ui.png') });
    ws.close();
  } catch (e) {
    log('ui_error', { error: String(e) });
  } finally {
    child.kill('SIGTERM');
    setTimeout(() => { try { child.kill('SIGKILL'); } catch {} }, 2000);
    writeFileSync(join(PROJ, 'CDP.flag'), '');
  }
})();
