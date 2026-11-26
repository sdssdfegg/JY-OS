/**
 * R3A packaged runtime verification via CDP against a DEDICATED TEST BUILD.
 * Launches packaged exe with host env sanitized (ELECTRON_RUN_AS_NODE/NODE_OPTIONS removed).
 * Verifies: window, React mount, UI->IPC ping, CSP meta + eval blocking, sender negatives,
 * safeStorage round-trip. NOT product code.
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

const EXE = process.argv[2];
const WORKDIR = process.argv[3];
const PORT = 9333;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = 'D:/源码开发/JY-OS/prototypes/desktop-shell-spike/evidence-r3/r3a-packaged-runtime.jsonl';
writeFileSync(OUT, '');
function rec(tag, o) { const l = JSON.stringify({ tag, ...o, iso: new Date().toISOString() }); console.log(l); appendFileSync(OUT, l + '\n'); }
let seq = 0;
function mk(ws, onEvent) { const p = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && p.has(m.id)) { const x = p.get(m.id); p.delete(m.id); m.error ? x.rej(new Error(JSON.stringify(m.error))) : x.res(m.result); } else if (m.method && onEvent) onEvent(m); }); return (method, params = {}) => new Promise((res, rej) => { const id = ++seq; p.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(cdp, expression) { const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); return r.result?.value; }

(async () => {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.NODE_OPTIONS;
  rec('host_env_sanitized', { runAsNode: env.ELECTRON_RUN_AS_NODE, nodeOptions: env.NODE_OPTIONS });
  const c = spawn(EXE, [], { cwd: WORKDIR, stdio: ['ignore', 'pipe', 'pipe'], env });
  let appLog = '';
  c.stdout.on('data', d => appLog += d.toString());
  c.stderr.on('data', d => appLog += d.toString());
  try {
    let page = null; const t0 = Date.now();
    while (Date.now() - t0 < 40000) {
      try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); const l = await r.json(); page = l.find(x => x.type === 'page' && x.url.startsWith('file://')); if (page) { rec('cdp_page', { url: page.url }); break; } } catch {}
      await sleep(500);
    }
    if (!page) { rec('no_cdp_page', { appLogTail: appLog.slice(-500) }); throw new Error('no CDP page'); }
    const ws = await new Promise((res, rej) => { const w = new WebSocket(page.webSocketDebuggerUrl); w.onopen = () => res(w); w.onerror = rej; });
    const cdp = mk(ws);
    await cdp('Runtime.enable'); await cdp('Page.enable');
    let mounted = false; for (let i = 0; i < 30; i++) { mounted = await ev(cdp, `!!document.querySelector('[data-ui-ready="mounted"]')`); if (mounted) break; await sleep(300); }
    rec('T_packaged_react_mounted', { mounted, url: await ev(cdp, `location.href`), rootLen: await ev(cdp, `document.getElementById('root')?.innerHTML.length ?? -1`) });

    // UI -> IPC ping via real button click
    const clicked = await ev(cdp, `(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('IPC Ping'));if(!b)return false;b.click();return true})()`);
    await sleep(1200);
    const uiText = await ev(cdp, `document.body.innerText`);
    const pingLine = typeof uiText === 'string' ? uiText.split('\n').find(l => l.includes('pong')) : null;
    rec('T_packaged_ui_ipc_ping', { clicked, line: pingLine, pass: !!pingLine && pingLine.includes('win32') });

    // CSP meta content (file:// has no HTTP header)
    const metaCsp = await ev(cdp, `document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content ?? null`);
    const hasUnsafeEval = typeof metaCsp === 'string' && /unsafe-eval/.test(metaCsp);
    const hasDevOrigin = typeof metaCsp === 'string' && /5188|127\.0\.0\.1|localhost|:\*/.test(metaCsp);
    const hasFrameAncestors = typeof metaCsp === 'string' && /frame-ancestors/.test(metaCsp);
    rec('T_packaged_csp_meta', { metaCsp, hasUnsafeEval, hasDevOrigin, hasFrameAncestors, pass: !!metaCsp && !hasUnsafeEval && !hasDevOrigin && !hasFrameAncestors });

    // CSP negative: eval must be blocked at runtime (script-src 'self', no unsafe-eval)
    const evalTest = await ev(cdp, `(()=>{try{const r=eval('1+1');return {blocked:false,result:r}}catch(e){return {blocked:true,error:String(e).slice(0,120)}}})()`);
    rec('T_packaged_csp_eval_blocked', { ...evalTest, pass: evalTest.blocked === true });

    // sender negatives: sub-frame has no API
    const iframeProbe = await ev(cdp, `(async()=>{const f=document.createElement('iframe');f.src=location.href;document.body.appendChild(f);await new Promise(r=>f.addEventListener('load',r,{once:true}));await new Promise(r=>setTimeout(r,400));const t=typeof f.contentWindow.spike;f.remove();return t})()`);
    rec('T_packaged_sender_subframe', { spikeType: iframeProbe, pass: iframeProbe === 'undefined' });

    // safeStorage fake-value round-trip (test build only)
    const ss = await ev(cdp, `window.spike?.safeStorageTest ? window.spike.safeStorageTest() : null`);
    rec('T_packaged_safestorage', { response: ss, pass: !!ss && ss.available === true && ss.roundtrip === true });

    // preload API surface (test build includes safeStorageTest)
    const keys = await ev(cdp, `JSON.stringify(Object.keys(window.spike||{}))`);
    rec('T_packaged_api_surface_testbuild', { keys, note: 'test build; production build excludes safeStorageTest' });

    const shot = await cdp('Page.captureScreenshot', { format: 'png' });
    writeFileSync('D:/源码开发/JY-OS/prototypes/desktop-shell-spike/evidence-r3/r3a-packaged-ui.png', Buffer.from(shot.data, 'base64'));
    rec('screenshot', { path: 'evidence-r3/r3a-packaged-ui.png' });
    ws.close();
  } catch (e) { rec('verify_error', { error: String(e), appLogTail: appLog.slice(-800) }); }
  finally {
    try { execSync('taskkill /F /IM JYOS-Desktop-Spike.exe /T', { stdio: 'ignore' }); } catch {}
    setTimeout(() => process.exit(0), 1000);
  }
})();
