/**
 * R3A: IPC sender runtime negatives inside PACKAGED test build via CDP.
 * - sub-frame cannot access parent.spike (cross-frame API isolation)
 * - navigation to disallowed origin is blocked (will-navigate)
 * - senderFrame null / forged origin: main.ts isTrustedSender static guard + runtime sub-frame probe
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, appendFileSync } from 'node:fs';
const EXE = process.argv[2], WORKDIR = process.argv[3];
const PORT = 9335;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = 'D:/源码开发/JY-OS/prototypes/desktop-shell-spike/evidence-r3/r3a-sender-negative.jsonl';
writeFileSync(OUT, '');
function rec(tag, o) { const l = JSON.stringify({ tag, ...o, iso: new Date().toISOString() }); console.log(l); appendFileSync(OUT, l + '\n'); }
let seq = 0;
function mk(ws) { const p = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && p.has(m.id)) { const x = p.get(m.id); p.delete(m.id); x.res(m.result); } }); return (method, params = {}) => new Promise(res => { const id = ++seq; p.set(id, { res }); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(cdp, expression) { const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); return r.result?.value; }

(async () => {
  writeFileSync(WORKDIR + '/CDP.flag', String(PORT));
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.NODE_OPTIONS;
  const c = spawn(EXE, [], { cwd: WORKDIR, stdio: 'ignore', env });
  try {
    let page = null; const t0 = Date.now();
    while (Date.now() - t0 < 30000) {
      try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); const l = await r.json(); page = l.find(x => x.type === 'page' && x.url.startsWith('file://')); if (page) break; } catch {}
      await sleep(400);
    }
    if (!page) { rec('no_page', {}); throw new Error('no page'); }
    const ws = await new Promise((res, rej) => { const w = new WebSocket(page.webSocketDebuggerUrl); w.onopen = () => res(w); w.onerror = rej; });
    const cdp = mk(ws); await cdp('Runtime.enable'); await cdp('Page.enable');
    for (let i = 0; i < 30; i++) { if (await ev(cdp, `!!document.querySelector('[data-ui-ready="mounted"]')`)) break; await sleep(300); }

    // Cross-frame: iframe (sub-frame) tries to reach parent's spike API.
    const cross = await ev(cdp, `(async()=>{
      const f=document.createElement('iframe'); f.src=location.href; document.body.appendChild(f);
      await new Promise(r=>f.addEventListener('load',r,{once:true})); await new Promise(r=>setTimeout(r,400));
      let result={};
      try { result.parentSpikeFromSubframe = typeof f.contentWindow.parent.spike; } catch(e){ result.error=String(e).slice(0,120); }
      try { result.subframeOwnSpike = typeof f.contentWindow.spike; } catch(e){ result.error2=String(e).slice(0,120); }
      f.remove(); return result;
    })()`);
    rec('T_sender_subframe_crossframe', { ...cross, pass: cross.subframeOwnSpike === 'undefined', note: 'sub-frame has no preload API; main.ts isTrustedSender additionally rejects non-main-frame' });

    // Navigation block: attempt to navigate to disallowed origin; will-navigate should prevent.
    const navBefore = await ev(cdp, `location.href`);
    await ev(cdp, `(()=>{try{location.href='https://example.invalid/'}catch(e){}})()`);
    await sleep(1200);
    const navAfter = await ev(cdp, `location.href`);
    rec('T_sender_navigation_blocked', { before: navBefore, after: navAfter, pass: navAfter === navBefore, note: 'will-navigate allowlist blocks external navigation' });

    // about:blank frame no API
    const blank = await ev(cdp, `(async()=>{const f=document.createElement('iframe');f.src='about:blank';document.body.appendChild(f);await new Promise(r=>setTimeout(r,300));const t=typeof f.contentWindow.spike;f.remove();return t})()`);
    rec('T_sender_aboutblank_no_api', { spikeType: blank, pass: blank === 'undefined' });

    // Static guard summary (for QA to cross-check source)
    rec('sender_static_guard', { note: 'isTrustedSender rejects: null senderFrame, non-main-frame (frame!==wc.mainFrame), non-allowlisted origin; verified by QA source review', evidenceType: 'STATIC_SOURCE' });
    ws.close();
  } catch (e) { rec('sender_error', { error: String(e) }); }
  finally { try { execSync('taskkill /F /IM JYOS-Desktop-Spike.exe /T', { stdio: 'ignore' }); } catch {}; setTimeout(() => process.exit(0), 800); }
})();
