/**
 * R2-01/R2-02 UI end-to-end verification via CDP.
 * Waits for APP_UI_READY, clicks IPC Ping, asserts pong/win32, screenshots.
 * Runs in dev mode (Electron 45 forbids remote debugging in packaged app).
 * NOT product code.
 */
import { spawn } from 'node:child_process';
import { writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

const PROJ = process.cwd();
const EVID = join(PROJ, 'evidence-r2');
const PORT = 9333;
const VPORT = 5188;
const NODE = process.execPath;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = join(EVID, 'r2-01-ui-roundtrip.jsonl');
writeFileSync(OUT, '');
function rec(tag, obj) { const l = JSON.stringify({ tag, ...obj, iso: new Date().toISOString() }); console.log(l); appendFileSync(OUT, l + '\n'); }
async function waitHttp(url, timeout = 30000) { const t0 = Date.now(); while (Date.now() - t0 < timeout) { try { const r = await fetch(url); if (r.ok) return true; } catch {} await sleep(300); } return false; }
let seq = 0;
function makeCdp(ws) { const p = new Map(); ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && p.has(m.id)) { const { res, rej } = p.get(m.id); p.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } }); return (method, params = {}) => new Promise((res, rej) => { const id = ++seq; p.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(cdp, expression) { const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); return r.result?.value; }

(async () => {
  writeFileSync(join(PROJ, 'CDP.flag'), String(PORT));
  writeFileSync(join(PROJ, 'SELFTEST.flag'), '');
  const vite = spawn(NODE, [join(PROJ, 'node_modules', 'vite', 'bin', 'vite.js'), '--config', 'vite.renderer.config.ts', '--port', String(VPORT), '--strictPort', '--host', '127.0.0.1'], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'] });
  vite.stdout.on('data', d => process.stdout.write(`[vite] ${d}`));
  vite.stderr.on('data', d => process.stderr.write(`[vite-err] ${d}`));
  if (!await waitHttp(`http://127.0.0.1:${VPORT}/`, 30000)) { rec('vite_fail', {}); vite.kill(); process.exit(1); }

  const PNPM = 'C:/Users/Windows/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/corepack/shims/pnpm.cmd';
  const app = spawn(`"${PNPM}" start`, [], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, MAIN_WINDOW_VITE_DEV_SERVER_URL: `http://127.0.0.1:${VPORT}` }, shell: true });
  let appLog = '';
  app.stdout.on('data', d => { const s = d.toString(); appLog += s; if (s.includes('APP_UI_READY')) rec('app_ui_ready_log', { line: s.trim().slice(0, 200) }); });
  // R2-04: capture timing triple from accumulated stdout (never overwrite).
  const timingFile = join(EVID, 'r2-04-timing-runs.jsonl');
  app.stderr.on('data', d => process.stderr.write(`[app-err] ${d}`));

  try {
    let page = null; const t0 = Date.now();
    while (Date.now() - t0 < 45000) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); const l = await r.json(); page = l.find(x => x.type === 'page' && x.url.startsWith('http')); if (page) break; } catch {} await sleep(400); }
    if (!page) { rec('no_page', {}); throw new Error('no page'); }
    const ws = await new Promise((res, rej) => { const w = new WebSocket(page.webSocketDebuggerUrl); w.onopen = () => res(w); w.onerror = rej; });
    const cdp = makeCdp(ws);
    await cdp('Runtime.enable'); await cdp('Page.enable');

    // wait for React mount (data-ui-ready)
    let mounted = false;
    for (let i = 0; i < 30; i++) { mounted = await ev(cdp, `!!document.querySelector('[data-ui-ready="mounted"]')`); if (mounted) break; await sleep(300); }
    rec('react_mounted', { mounted, rootLen: await ev(cdp, `document.getElementById('root')?.innerHTML.length ?? -1`) });
    if (!mounted) throw new Error('React not mounted');

    // click IPC Ping
    const click = await ev(cdp, `(() => { const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('IPC Ping')); if(!b) return {clicked:false}; b.click(); return {clicked:true,label:b.textContent}; })()`);
    rec('ipc_ping_click', click);
    await sleep(1200);
    const text = await ev(cdp, `document.body.innerText`);
    rec('ui_text_after_ping', { text });
    const line = typeof text === 'string' ? text.split('\n').find(l => l.includes('pong')) : null;
    const pass = !!line && line.includes('win32');
    rec('T7_ui_ipc_roundtrip', { pass, evidence: line });

    // R2-04: append one timing run (never overwrite) from accumulated stdout.
    const m1 = appLog.match(/startup-did-finish-load elapsed_ms=(\d+)/);
    const m2 = appLog.match(/"test":"APP_UI_READY"[^\n]*"elapsed_ms":(\d+)/);
    try {
      appendFileSync(timingFile, JSON.stringify({
        didFinish: m1 ? Number(m1[1]) : null,
        uiReady: m2 ? Number(m2[1]) : null,
        diff: (m1 && m2) ? Number(m2[1]) - Number(m1[1]) : null,
        runTag: process.env.R2_RUN_TAG || 'unlabeled',
        iso: new Date().toISOString()
      }) + '\n');
    } catch {}

    const shot = await cdp('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(EVID, 'r2-01-ui-ping.png'), Buffer.from(shot.data, 'base64'));
    rec('screenshot', { path: join(EVID, 'r2-01-ui-ping.png') });
    rec('app_log_has_ui_ready', { present: appLog.includes('APP_UI_READY') });
    ws.close();
  } catch (e) { rec('ui_error', { error: String(e) }); }
  finally {
    if (!app.killed) app.kill('SIGTERM');
    if (!vite.killed) vite.kill('SIGTERM');
    writeFileSync(join(PROJ, 'CDP.flag'), '');
    setTimeout(() => process.exit(0), 1500);
  }
})();
