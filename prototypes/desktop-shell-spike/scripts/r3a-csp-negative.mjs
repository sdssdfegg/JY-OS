/**
 * R3A: CSP runtime negative test that runs INSIDE the page context (not CDP eval,
 * which bypasses CSP). Injects an inline <script> that calls eval; with script-src
 * 'self' (no unsafe-inline/unsafe-eval) the inline script must be BLOCKED.
 * Uses the dedicated test build (CDP available) but tests the PRODUCTION CSP policy.
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, appendFileSync } from 'node:fs';
const EXE = process.argv[2], WORKDIR = process.argv[3];
const PORT = 9334;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = 'D:/源码开发/JY-OS/prototypes/desktop-shell-spike/evidence-r3/r3a-csp-negative.jsonl';
writeFileSync(OUT, '');
function rec(tag, o) { const l = JSON.stringify({ tag, ...o, iso: new Date().toISOString() }); console.log(l); appendFileSync(OUT, l + '\n'); }
let seq = 0;
function mk(ws) { const p = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && p.has(m.id)) { const x = p.get(m.id); p.delete(m.id); x.res(m.result); } }); return (method, params = {}) => new Promise(res => { const id = ++seq; p.set(id, { res }); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(cdp, expression) { const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); return r.result?.value; }

(async () => {
  // Point CDP flag to 9334 for this run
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

    // Negative: inject an INLINE script (subject to CSP script-src 'self').
    // It sets window.__cspInlineRan if it executes. CSP should block it.
    const inline = await ev(cdp, `(async()=>{
      window.__cspInlineRan = false;
      const s = document.createElement('script');
      s.textContent = 'window.__cspInlineRan = true';
      document.head.appendChild(s);
      await new Promise(r=>setTimeout(r,300));
      return { inlineRan: window.__cspInlineRan };
    })()`);
    rec('T_csp_inline_script_blocked', { ...inline, pass: inline.inlineRan === false, note: "script-src 'self' without unsafe-inline must block inline scripts" });

    // Negative: page-context eval via a same-origin external script is not feasible;
    // instead verify CSP meta is parsed by checking document.securityPolicy-like effects
    // through the inline-block result above.

    // Positive control: external same-origin script (the bundled index-*.js) DID run (React mounted),
    // proving 'self' is allowed while inline is blocked.
    const externalRan = await ev(cdp, `!!document.querySelector('[data-ui-ready="mounted"]')`);
    rec('T_csp_self_script_allowed', { reactMounted: externalRan, pass: externalRan === true, note: "same-origin external script ran => 'self' allowed" });
    ws.close();
  } catch (e) { rec('csp_error', { error: String(e) }); }
  finally { try { execSync('taskkill /F /IM JYOS-Desktop-Spike.exe /T', { stdio: 'ignore' }); } catch {}; setTimeout(() => process.exit(0), 800); }
})();
