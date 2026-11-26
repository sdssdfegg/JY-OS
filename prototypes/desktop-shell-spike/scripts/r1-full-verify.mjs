/**
 * WP-01-R1 full verification: UI roundtrip (T7), startup (T11/T12), idle memory (T13).
 * Starts Vite dev server + Electron (CDP enabled via CDP.flag), drives UI, samples memory.
 * Uses Node 24 built-ins only. NOT product code.
 */
import { spawn } from 'node:child_process';
import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PROJ = process.cwd();
const EVID = join(PROJ, 'evidence-r1');
const PORT = 9333;
const VPORT = 5188;
const NODE = process.execPath;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function log(tag, obj) {
  const line = JSON.stringify({ tag, ...obj, iso: new Date().toISOString() });
  console.log(line);
  try { appendFileSync(join(EVID, 'r1-full.jsonl'), line + '\n'); } catch {}
}
let seq = 0;
function cdp(ws, method, params = {}) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    const h = (ev) => { const m = JSON.parse(ev.data); if (m.id === id) { ws.removeEventListener('message', h); m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result); } };
    ws.addEventListener('message', h);
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evalJs(ws, expression) {
  const r = await cdp(ws, 'Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return r.result?.value;
}
async function waitHttp(url, timeout = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { const r = await fetch(url); if (r.ok) return true; } catch {}
    await sleep(300);
  }
  return false;
}

// Memory sampling via powershell.exe spawned from Node (not from Bash tool).
async function sampleOnce() {
  const ps = `Get-Process -Name electron -ErrorAction SilentlyContinue | ForEach-Object { "{0},{1},{2},{3}" -f $_.Id,$_.ProcessName,$_.WorkingSet64,$_.PrivateMemorySize64 }`;
  return await new Promise((resolve) => {
    const p = spawn('powershell.exe', ['-NoProfile', '-Command', ps], { stdio: ['ignore', 'pipe', 'ignore'] });
    let buf = ''; p.stdout.on('data', (d) => buf += d.toString());
    p.on('close', () => resolve(buf));
  });
}

(async () => {
  writeFileSync(join(EVID, '.full-start'), '');
  writeFileSync(join(PROJ, 'CDP.flag'), String(PORT));
  writeFileSync(join(PROJ, 'SELFTEST.flag'), '');

  // 1) Vite dev server
  const vite = spawn(NODE, [join(PROJ, 'node_modules', 'vite', 'bin', 'vite.js'), '--config', 'vite.renderer.config.ts', '--port', String(VPORT), '--strictPort', '--host', '127.0.0.1'], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'] });
  vite.stdout.on('data', (d) => process.stdout.write(`[vite] ${d}`));
  vite.stderr.on('data', (d) => process.stderr.write(`[vite-err] ${d}`));
  const viteOk = await waitHttp(`http://127.0.0.1:${VPORT}/`, 30000);
  log('vite_server', { ok: viteOk, url: `http://127.0.0.1:${VPORT}/` });
  if (!viteOk) { vite.kill(); process.exit(1); }

  // 2) Electron via forge start, with dev server URL env + CDP flag
  const PNPM = 'C:/Users/Windows/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/corepack/shims/pnpm.cmd';
  const env = { ...process.env, MAIN_WINDOW_VITE_DEV_SERVER_URL: `http://127.0.0.1:${VPORT}` };
  const t0 = Date.now();
  const app = spawn(`"${PNPM}" start`, [], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'], env, shell: true });
  app.stdout.on('data', (d) => process.stdout.write(`[app] ${d}`));
  app.stderr.on('data', (d) => process.stderr.write(`[app-err] ${d}`));

  try {
    // 3) wait CDP page
    let page = null;
    const t1 = Date.now();
    while (Date.now() - t1 < 45000) {
      try {
        const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
        const list = await r.json();
        page = list.find((x) => x.type === 'page' && x.url.includes('127.0.0.1'));
        if (page) break;
      } catch {}
      await sleep(400);
    }
    if (!page) { log('T7_ipc_ui_roundtrip', { pass: false, reason: 'no CDP page' }); throw new Error('no page'); }
    const externalMs = Date.now() - t0;
    log('startup_external_to_page', { ms: externalMs, url: page.url });

    const ws = await new Promise((res, rej) => { const w = new WebSocket(page.webSocketDebuggerUrl); w.onopen = () => res(w); w.onerror = rej; });
    await cdp(ws, 'Runtime.enable');
    await cdp(ws, 'Page.enable');

    // wait for React render
    let text = '';
    for (let i = 0; i < 20; i++) { text = await evalJs(ws, 'document.body.innerText'); if (text && text.includes('IPC Ping')) break; await sleep(300); }
    log('ui_before', { text });

    // T7: click IPC Ping
    const click = await evalJs(ws, `(() => { const b=Array.from(document.querySelectorAll('button')).find(x=>x.textContent.includes('IPC Ping')); if(!b) return {clicked:false, buttons:Array.from(document.querySelectorAll('button')).map(x=>x.textContent)}; b.click(); return {clicked:true,label:b.textContent}; })()`);
    log('ui_click', click);
    await sleep(1200);
    const after = await evalJs(ws, 'document.body.innerText');
    log('ui_after', { text: after });
    const pass = typeof after === 'string' && after.includes('pong') && after.includes('win32');
    log('T7_ipc_ui_roundtrip', { pass, evidence: after?.split('\n').find(l => l.toLowerCase().includes('pong')) || null });

    // screenshot
    const shot = await cdp(ws, 'Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(EVID, 'r1-02-ipc-ui.png'), Buffer.from(shot.data, 'base64'));
    log('screenshot', { path: join(EVID, 'r1-02-ipc-ui.png') });

    // T13: idle memory, wait 60s then sample 60s at 1s
    log('memory_wait_start', {});
    await sleep(60000);
    const csv = join(EVID, 'r1-05-memory.csv');
    writeFileSync(csv, 'ts_ms,pid,name,working_set_bytes,private_bytes\n');
    const ms0 = Date.now();
    let samples = 0;
    while (Date.now() - ms0 < 60000) {
      const ts = Date.now() - ms0;
      const out = await sampleOnce();
      for (const line of out.split(/\r?\n/).map(x => x.trim()).filter(Boolean)) { appendFileSync(csv, `${ts},${line}\n`); samples++; }
      await sleep(1000);
    }
    log('T13_memory_sampled', { samples, duration_s: (Date.now() - ms0) / 1000, csv });

    ws.close();
  } catch (e) {
    log('r1_error', { error: String(e) });
  } finally {
    if (!app.killed) app.kill('SIGTERM');
    if (!vite.killed) vite.kill('SIGTERM');
    writeFileSync(join(PROJ, 'CDP.flag'), '');
    setTimeout(() => process.exit(0), 1500);
  }
})();
