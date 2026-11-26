/**
 * R2-01 white-screen diagnosis — captures renderer exceptions, console, network failures.
 * Starts Vite dev server + Electron (CDP), enables Runtime/Log/Network domains, reloads page,
 * dumps all diagnostic events. NOT product code.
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
const OUT = join(EVID, 'r2-01-diagnosis.jsonl');
writeFileSync(OUT, '');
function rec(tag, obj) {
  const l = JSON.stringify({ tag, ...obj, iso: new Date().toISOString() });
  console.log(l);
  appendFileSync(OUT, l + '\n');
}
async function waitHttp(url, timeout = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { const r = await fetch(url); if (r.ok) return true; } catch {}
    await sleep(300);
  }
  return false;
}
let seq = 0;
function makeCdp(ws, onEvent) {
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
    else if (m.method) onEvent(m);
  });
  return (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
}

(async () => {
  writeFileSync(join(PROJ, 'CDP.flag'), String(PORT));
  writeFileSync(join(PROJ, 'SELFTEST.flag'), '');
  const vite = spawn(NODE, [join(PROJ, 'node_modules', 'vite', 'bin', 'vite.js'), '--config', 'vite.renderer.config.ts', '--port', String(VPORT), '--strictPort', '--host', '127.0.0.1'], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'] });
  vite.stdout.on('data', (d) => process.stdout.write(`[vite] ${d}`));
  vite.stderr.on('data', (d) => process.stderr.write(`[vite-err] ${d}`));
  if (!await waitHttp(`http://127.0.0.1:${VPORT}/`, 30000)) { rec('vite_fail', {}); vite.kill(); process.exit(1); }
  rec('vite_ready', { url: `http://127.0.0.1:${VPORT}/` });

  const PNPM = 'C:/Users/Windows/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/corepack/shims/pnpm.cmd';
  const app = spawn(`"${PNPM}" start`, [], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, MAIN_WINDOW_VITE_DEV_SERVER_URL: `http://127.0.0.1:${VPORT}` }, shell: true });
  app.stdout.on('data', (d) => process.stdout.write(`[app] ${d}`));
  app.stderr.on('data', (d) => process.stderr.write(`[app-err] ${d}`));

  try {
    let page = null;
    const t0 = Date.now();
    while (Date.now() - t0 < 45000) {
      try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); const list = await r.json(); page = list.find((x) => x.type === 'page' && x.url.startsWith('http')); if (page) break; } catch {}
      await sleep(400);
    }
    if (!page) { rec('no_page', {}); throw new Error('no page'); }
    rec('page_found', { url: page.url });
    const ws = await new Promise((res, rej) => { const w = new WebSocket(page.webSocketDebuggerUrl); w.onopen = () => res(w); w.onerror = rej; });
    const cdp = makeCdp(ws, (m) => {
      const p = m.params || {};
      if (m.method === 'Runtime.exceptionThrown') rec('EXCEPTION', { text: p.exceptionDetails?.text, line: p.exceptionDetails?.lineNumber, url: p.exceptionDetails?.url, desc: p.exceptionDetails?.exception?.description });
      else if (m.method === 'Runtime.consoleAPICalled') rec('CONSOLE', { type: p.type, args: (p.args || []).map(a => a.value ?? a.description ?? a.type) });
      else if (m.method === 'Log.entryAdded') rec('LOG', { level: p.entry?.level, source: p.entry?.source, text: p.entry?.text, url: p.entry?.url, line: p.entry?.lineNumber });
      else if (m.method === 'Network.loadingFailed') rec('NETFAIL', { errorText: p.errorText, requestId: p.requestId, type: p.type });
      else if (m.method === 'Network.responseReceived' && p.response?.status >= 400) rec('NETSTATUS', { status: p.response.status, url: p.response.url });
    });
    await cdp('Runtime.enable');
    await cdp('Log.enable');
    await cdp('Network.enable');
    await cdp('Page.enable');
    rec('domains_enabled', {});

    // probe current DOM state before reload
    const probe = await cdp('Runtime.evaluate', { expression: `JSON.stringify({ready:document.readyState, rootLen:document.getElementById('root')?.innerHTML.length ?? -1, spikeType:typeof window.spike, scripts:[...document.scripts].map(s=>s.src||'inline'), url:location.href})`, returnByValue: true });
    rec('probe_before_reload', { result: probe.result?.value });

    rec('reload_start', {});
    await cdp('Page.reload', { ignoreCache: true });
    await sleep(10000);

    const probe2 = await cdp('Runtime.evaluate', { expression: `JSON.stringify({ready:document.readyState, rootLen:document.getElementById('root')?.innerHTML.length ?? -1, bodyText:document.body.innerText.slice(0,300), spikeType:typeof window.spike, hasPing:!!window.spike?.ping, scripts:[...document.scripts].map(s=>s.src||'inline')})`, returnByValue: true });
    rec('probe_after_reload', { result: probe2.result?.value });

    const shot = await cdp('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(EVID, 'r2-01-white-screen-diagnosis.png'), Buffer.from(shot.data, 'base64'));
    rec('screenshot', { path: join(EVID, 'r2-01-white-screen-diagnosis.png') });
    ws.close();
  } catch (e) { rec('diag_error', { error: String(e) }); }
  finally {
    if (!app.killed) app.kill('SIGTERM');
    if (!vite.killed) vite.kill('SIGTERM');
    writeFileSync(join(PROJ, 'CDP.flag'), '');
    setTimeout(() => process.exit(0), 1500);
  }
})();
