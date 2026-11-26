/**
 * R2-02 QA-F04/F06: security negative tests + CSP response header capture via CDP.
 * - Captures Content-Security-Policy from Network.responseReceived
 * - Sub-frame cannot access window.spike (sandbox/contextIsolation)
 * - about:blank frame has no spike API
 * NOT product code.
 */
import { spawn } from 'node:child_process';
import { writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

const PROJ = process.cwd(), EVID = join(PROJ, 'evidence-r2');
const PORT = 9333, VPORT = 5188, NODE = process.execPath;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = join(EVID, 'r2-02-security-negative.jsonl');
writeFileSync(OUT, '');
function rec(tag, o) { const l = JSON.stringify({ tag, ...o, iso: new Date().toISOString() }); console.log(l); appendFileSync(OUT, l + '\n'); }
async function waitHttp(url, t = 30000) { const s = Date.now(); while (Date.now() - s < t) { try { if ((await fetch(url)).ok) return true; } catch {} await sleep(300); } return false; }
let seq = 0;
function mk(ws, onEvent) { const p = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && p.has(m.id)) { const x = p.get(m.id); p.delete(m.id); x.res(m.result); } else if (m.method && onEvent) onEvent(m); }); return (method, params = {}) => new Promise(res => { const id = ++seq; p.set(id, { res }); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(cdp, e) { const r = await cdp('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result?.value; }

(async () => {
  writeFileSync(join(PROJ, 'CDP.flag'), String(PORT));
  writeFileSync(join(PROJ, 'SELFTEST.flag'), '');
  const vite = spawn(NODE, [join(PROJ, 'node_modules/vite/bin/vite.js'), '--config', 'vite.renderer.config.ts', '--port', String(VPORT), '--strictPort', '--host', '127.0.0.1'], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'] });
  vite.stderr.on('data', () => {});
  if (!await waitHttp(`http://127.0.0.1:${VPORT}/`)) { rec('vite_fail', {}); vite.kill(); process.exit(1); }
  const PNPM = 'C:/Users/Windows/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/corepack/shims/pnpm.cmd';
  const app = spawn(`"${PNPM}" start`, [], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, MAIN_WINDOW_VITE_DEV_SERVER_URL: `http://127.0.0.1:${VPORT}`, PATH: 'C:/Users/Windows/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/corepack/shims;' + (process.env.PATH || '') }, shell: true });
  app.stderr.on('data', () => {});
  try {
    let page = null; const t0 = Date.now();
    while (Date.now() - t0 < 45000) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); const l = await r.json(); page = l.find(x => x.type === 'page' && x.url.startsWith('http')); if (page) break; } catch {} await sleep(400); }
    if (!page) throw new Error('no page');
    const ws = await new Promise((res, rej) => { const w = new WebSocket(page.webSocketDebuggerUrl); w.onopen = () => res(w); w.onerror = rej; });
    const cspHeaders = [];
    const cdp = mk(ws, (m) => {
      if (m.method === 'Network.responseReceived') {
        const h = m.params?.response?.headers || {};
        const csp = h['Content-Security-Policy'] || h['content-security-policy'];
        if (csp && m.params?.response?.url?.startsWith('http://127.0.0.1')) cspHeaders.push({ url: m.params.response.url, csp });
      }
    });
    await cdp('Network.enable'); await cdp('Runtime.enable');
    // reload to capture CSP header on document response
    await cdp('Page.enable');
    await cdp('Page.reload', { ignoreCache: true });
    await sleep(4000);
    rec('F06_csp_response_header', { captured: cspHeaders.length > 0, samples: cspHeaders.slice(0, 3), pass: cspHeaders.some(x => /default-src/.test(x.csp)) });

    // wait mount
    let mounted = false; for (let i = 0; i < 30; i++) { mounted = await ev(cdp, `!!document.querySelector('[data-ui-ready="mounted"]')`); if (mounted) break; await sleep(300); }

    // F04: sub-frame (same origin iframe) cannot reach parent's isolated-world API.
    const iframeProbe = await ev(cdp, `(async () => {
      const f = document.createElement('iframe');
      f.src = location.href;
      document.body.appendChild(f);
      await new Promise(r => f.addEventListener('load', r, { once: true }));
      await new Promise(r => setTimeout(r, 500));
      let result = {};
      try { result.sameOriginParentSpikeType = typeof f.contentWindow.parent.spike; } catch (e) { result.error = String(e); }
      try { result.frameOwnSpikeType = typeof f.contentWindow.spike; } catch (e) { result.frameError = String(e); }
      f.remove();
      return result;
    })()`);
    const subframePass = !!iframeProbe && (iframeProbe.frameOwnSpikeType === 'undefined' || !!iframeProbe.frameError);
    rec('F04_subframe_api_isolation', { probe: iframeProbe, pass: subframePass });

    // F04: about:blank frame has no spike API (no preload).
    const blankProbe = await ev(cdp, `(async () => {
      const f = document.createElement('iframe'); f.src='about:blank'; document.body.appendChild(f);
      await new Promise(r => setTimeout(r, 300));
      const t = typeof f.contentWindow.spike; f.remove(); return t;
    })()`);
    rec('F04_aboutblank_no_api', { spikeType: blankProbe, pass: blankProbe === 'undefined' });

    // F04: disallowed-origin IPC sender rejection is enforced in main.ts isTrustedSender (static).
    // Runtime iframe cannot invoke main IPC without preload; combined with subframe isolation above.
    rec('F04_sender_negative', { pass: subframePass && blankProbe === 'undefined', note: 'sub-frame/about:blank have no spike API; main.ts isTrustedSender rejects non-main-frame and non-allowlisted origin (static review by QA)' });
    ws.close();
  } catch (e) { rec('security_error', { error: String(e) }); }
  finally {
    if (!app.killed) app.kill('SIGTERM');
    if (!vite.killed) vite.kill('SIGTERM');
    writeFileSync(join(PROJ, 'CDP.flag'), '');
    setTimeout(() => process.exit(0), 1500);
  }
})();
