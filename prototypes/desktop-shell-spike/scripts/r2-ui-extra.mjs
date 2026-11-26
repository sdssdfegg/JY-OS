/**
 * R2-02 negative tests + R2-06.1 safeStorage via CDP.
 * Verifies: legal ping, invalid runMockTask params rejected, safeStorage fake-value roundtrip.
 * NOT product code.
 */
import { spawn } from 'node:child_process';
import { writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

const PROJ = process.cwd();
const EVID = join(PROJ, 'evidence-r2');
const PORT = 9333, VPORT = 5188, NODE = process.execPath;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = join(EVID, 'r2-02-ipc-negative-safeStorage.jsonl');
writeFileSync(OUT, '');
function rec(tag, obj) { const l = JSON.stringify({ tag, ...obj, iso: new Date().toISOString() }); console.log(l); appendFileSync(OUT, l + '\n'); }
async function waitHttp(url, t = 30000) { const s = Date.now(); while (Date.now() - s < t) { try { if ((await fetch(url)).ok) return true; } catch {} await sleep(300); } return false; }
let seq = 0;
function mk(ws) { const p = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && p.has(m.id)) { const x = p.get(m.id); p.delete(m.id); m.error ? x.rej(new Error(JSON.stringify(m.error))) : x.res(m.result); } }); return (method, params = {}) => new Promise((res, rej) => { const id = ++seq; p.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(cdp, expression) { const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); return r.result?.value; }

(async () => {
  writeFileSync(join(PROJ, 'CDP.flag'), String(PORT));
  writeFileSync(join(PROJ, 'SELFTEST.flag'), '');
  const vite = spawn(NODE, [join(PROJ, 'node_modules/vite/bin/vite.js'), '--config', 'vite.renderer.config.ts', '--port', String(VPORT), '--strictPort', '--host', '127.0.0.1'], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'] });
  vite.stdout.on('data', d => process.stdout.write(`[vite] ${d}`));
  if (!await waitHttp(`http://127.0.0.1:${VPORT}/`)) { rec('vite_fail', {}); vite.kill(); process.exit(1); }
  const PNPM = 'C:/Users/Windows/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/corepack/shims/pnpm.cmd';
  const app = spawn(`"${PNPM}" start`, [], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, MAIN_WINDOW_VITE_DEV_SERVER_URL: `http://127.0.0.1:${VPORT}` }, shell: true });
  app.stdout.on('data', d => process.stdout.write(`[app] ${d}`));
  app.stderr.on('data', d => process.stderr.write(`[err] ${d}`));
  try {
    let page = null; const t0 = Date.now();
    while (Date.now() - t0 < 45000) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); const l = await r.json(); page = l.find(x => x.type === 'page' && x.url.startsWith('http')); if (page) break; } catch {} await sleep(400); }
    if (!page) throw new Error('no page');
    const ws = await new Promise((res, rej) => { const w = new WebSocket(page.webSocketDebuggerUrl); w.onopen = () => res(w); w.onerror = rej; });
    const cdp = mk(ws); await cdp('Runtime.enable');
    let mounted = false; for (let i = 0; i < 30; i++) { mounted = await ev(cdp, `!!document.querySelector('[data-ui-ready="mounted"]')`); if (mounted) break; await sleep(300); }
    rec('react_mounted', { mounted });

    // legal ping
    const ping = await ev(cdp, `window.spike.ping()`);
    rec('legal_ping', { response: ping, pass: !!ping && ping.ok === true && ping.echo === 'pong' && ping.platform === 'win32' });

    // negative: invalid params (negative duration, non-number, huge)
    const neg1 = await ev(cdp, `window.spike.runMockTask(-5)`);
    rec('negative_duration', { response: neg1, pass: !!neg1 && neg1.state === 'failed' });
    const neg2 = await ev(cdp, `window.spike.runMockTask('abc')`);
    rec('negative_type', { response: neg2, pass: !!neg2 && neg2.state === 'failed' });
    const neg3 = await ev(cdp, `window.spike.runMockTask(999999)`);
    rec('negative_too_large', { response: neg3, pass: !!neg3 && neg3.state === 'failed' });

    // safeStorage fake-value roundtrip
    const ss = await ev(cdp, `window.spike.safeStorageTest()`);
    rec('safestorage_fake_roundtrip', { response: ss, pass: !!ss && ss.available === true && ss.roundtrip === true });

    // negative: no arbitrary path read API on window.spike
    const apiKeys = await ev(cdp, `JSON.stringify(Object.keys(window.spike||{}))`);
    rec('preload_api_surface', { keys: apiKeys, pass: !/readFile|writeFile|path|fs|unlink|ipcRenderer/i.test(apiKeys || '') });
    ws.close();
  } catch (e) { rec('error', { error: String(e) }); }
  finally {
    if (!app.killed) app.kill('SIGTERM');
    if (!vite.killed) vite.kill('SIGTERM');
    writeFileSync(join(PROJ, 'CDP.flag'), '');
    setTimeout(() => process.exit(0), 1500);
  }
})();
