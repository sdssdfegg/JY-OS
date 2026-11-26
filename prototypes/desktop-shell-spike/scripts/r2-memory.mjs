/**
 * R2-05 idle memory in FULLY RENDERED UI state: wait 60s stable, sample 60s @1s.
 * Captures all electron processes PID/WS/PrivateBytes/timestamp. NOT product code.
 */
import { spawn } from 'node:child_process';
import { writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

const PROJ = process.cwd();
const EVID = join(PROJ, 'evidence-r2');
const PORT = 9333, VPORT = 5188, NODE = process.execPath;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = join(EVID, 'r2-05-memory.jsonl');
writeFileSync(OUT, '');
function rec(tag, o) { const l = JSON.stringify({ tag, ...o, iso: new Date().toISOString() }); console.log(l); appendFileSync(OUT, l + '\n'); }
async function waitHttp(url, t = 30000) { const s = Date.now(); while (Date.now() - s < t) { try { if ((await fetch(url)).ok) return true; } catch {} await sleep(300); } return false; }
let seq = 0;
function mk(ws) { const p = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && p.has(m.id)) { const x = p.get(m.id); p.delete(m.id); x.res(m.result); } }); return (method, params = {}) => new Promise(res => { const id = ++seq; p.set(id, { res }); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(cdp, e) { const r = await cdp('Runtime.evaluate', { expression: e, returnByValue: true }); return r.result?.value; }
async function sampleOnce() {
  const ps = `Get-Process -Name electron -ErrorAction SilentlyContinue | ForEach-Object { "{0},{1},{2},{3}" -f $_.Id,$_.ProcessName,$_.WorkingSet64,$_.PrivateMemorySize64 }`;
  return await new Promise(res => { const p = spawn('powershell.exe', ['-NoProfile', '-Command', ps], { stdio: ['ignore', 'pipe', 'ignore'] }); let b = ''; p.stdout.on('data', d => b += d); p.on('close', () => res(b)); });
}

(async () => {
  writeFileSync(join(PROJ, 'CDP.flag'), String(PORT));
  writeFileSync(join(PROJ, 'SELFTEST.flag'), '');
  const vite = spawn(NODE, [join(PROJ, 'node_modules/vite/bin/vite.js'), '--config', 'vite.renderer.config.ts', '--port', String(VPORT), '--strictPort', '--host', '127.0.0.1'], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'] });
  vite.stderr.on('data', () => {});
  if (!await waitHttp(`http://127.0.0.1:${VPORT}/`)) { rec('vite_fail', {}); vite.kill(); process.exit(1); }
  const PNPM = 'C:/Users/Windows/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/corepack/shims/pnpm.cmd';
  const app = spawn(`"${PNPM}" start`, [], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, MAIN_WINDOW_VITE_DEV_SERVER_URL: `http://127.0.0.1:${VPORT}` }, shell: true });
  app.stderr.on('data', () => {});
  try {
    let page = null; const t0 = Date.now();
    while (Date.now() - t0 < 45000) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); const l = await r.json(); page = l.find(x => x.type === 'page' && x.url.startsWith('http')); if (page) break; } catch {} await sleep(400); }
    if (!page) throw new Error('no page');
    const ws = await new Promise((res, rej) => { const w = new WebSocket(page.webSocketDebuggerUrl); w.onopen = () => res(w); w.onerror = rej; });
    const cdp = mk(ws); await cdp('Runtime.enable');
    let mounted = false; for (let i = 0; i < 30; i++) { mounted = await ev(cdp, `!!document.querySelector('[data-ui-ready="mounted"]')`); if (mounted) break; await sleep(300); }
    rec('ui_state', { mounted, rootLen: await ev(cdp, `document.getElementById('root')?.innerHTML.length ?? -1`) });
    if (!mounted) throw new Error('React not mounted; cannot claim UI-state memory');

    rec('stabilize_start', { seconds: 60 });
    await sleep(60000);
    rec('stabilize_done', {});
    const csv = join(EVID, 'r2-05-memory.csv');
    writeFileSync(csv, 'ts_ms,pid,name,working_set_bytes,private_bytes\n');
    const s0 = Date.now(); let samples = 0;
    while (Date.now() - s0 < 60000) {
      const ts = Date.now() - s0;
      const out = await sampleOnce();
      for (const line of out.split(/\r?\n/).map(x => x.trim()).filter(Boolean)) { appendFileSync(csv, `${ts},${line}\n`); samples++; }
      await sleep(1000);
    }
    rec('T13_memory_ui_state', { pass: true, samples, duration_s: (Date.now() - s0) / 1000, csv });
    ws.close();
  } catch (e) { rec('memory_error', { error: String(e) }); }
  finally {
    if (!app.killed) app.kill('SIGTERM');
    if (!vite.killed) vite.kill('SIGTERM');
    writeFileSync(join(PROJ, 'CDP.flag'), '');
    setTimeout(() => process.exit(0), 1000);
  }
})();
