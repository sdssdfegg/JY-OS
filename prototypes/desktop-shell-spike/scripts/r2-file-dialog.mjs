/**
 * R2-03 native file dialog real interaction via CDP click + Windows SendKeys.
 * Cases: cancel, valid small, exact 256KiB, over 256KiB, invalid UTF-8.
 * Uses temp test files only. NOT product code.
 */
import { spawn } from 'node:child_process';
import { writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

const PROJ = process.cwd();
const EVID = join(PROJ, 'evidence-r2');
const TMP = 'C:/Temp/wp01-r2-test';
const PORT = 9333, VPORT = 5188, NODE = process.execPath;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = join(EVID, 'r2-03-file-dialog.jsonl');
writeFileSync(OUT, '');
function rec(tag, o) { const l = JSON.stringify({ tag, ...o, iso: new Date().toISOString() }); console.log(l); appendFileSync(OUT, l + '\n'); }
async function waitHttp(url, t = 30000) { const s = Date.now(); while (Date.now() - s < t) { try { if ((await fetch(url)).ok) return true; } catch {} await sleep(300); } return false; }
let seq = 0;
function mk(ws) { const p = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && p.has(m.id)) { const x = p.get(m.id); p.delete(m.id); x.res(m.result); } }); return (method, params = {}) => new Promise(res => { const id = ++seq; p.set(id, { res }); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(cdp, e) { const r = await cdp('Runtime.evaluate', { expression: e, returnByValue: true }); return r.result?.value; }
function sendKeys(keys, delayMs = 900) {
  return new Promise((resolve) => {
    const ps = `Add-Type -AssemblyName System.Windows.Forms; Start-Sleep -Milliseconds ${delayMs}; [System.Windows.Forms.SendKeys]::SendWait('${keys}')`;
    const p = spawn('powershell.exe', ['-NoProfile', '-Command', ps], { stdio: 'ignore' });
    p.on('close', () => resolve());
  });
}
/** Paste a file path via clipboard (avoids SendKeys escaping issues). */
function pastePath(path, delayMs = 1200) {
  return new Promise((resolve) => {
    const ps = `Add-Type -AssemblyName System.Windows.Forms; Set-Clipboard -Value '${path}'; Start-Sleep -Milliseconds ${delayMs}; [System.Windows.Forms.SendKeys]::SendWait('^v'); Start-Sleep -Milliseconds 300; [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')`;
    const p = spawn('powershell.exe', ['-NoProfile', '-Command', ps], { stdio: 'ignore' });
    p.on('close', () => resolve());
  });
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
    rec('react_mounted', { mounted });

    // Helper: click Open Text File then drive native dialog (keys or clipboard path), read UI result.
    async function dialogCase(name, action, expect) {
      const clicked = await ev(cdp, `(() => { const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Open Text File')); if(!b) return false; b.click(); return true; })()`);
      if (!clicked) { rec(name, { pass: false, error: 'button not found' }); return; }
      if (typeof action === 'object' && action.paste) await pastePath(action.paste, 1500);
      else await sendKeys(action, 1200);
      await sleep(1200);
      const fileText = await ev(cdp, `[...document.querySelectorAll('p')].map(p=>p.textContent).find(t=>t.startsWith('File:'))`);
      const ok = typeof fileText === 'string' && expect(fileText);
      rec(name, { pass: ok, ui: fileText });
    }

    // Cancel via ESC
    await dialogCase('T8_dialog_cancel', '{ESC}', t => t.includes('cancelled'));
    // Paste full Windows path via clipboard into the filename box.
    const winPath = (f) => ('C:\\Temp\\wp01-r2-test\\' + f);
    await dialogCase('T8_valid_small', { paste: winPath('small.txt') }, t => t.includes('chars') && !t.includes('error') && !t.includes('cancelled'));
    await dialogCase('T8_exact_256KiB', { paste: winPath('exact.txt') }, t => t.includes('chars') && !t.includes('拒绝') && !t.includes('cancelled'));
    await dialogCase('T8_over_256KiB', { paste: winPath('large.txt') }, t => t.includes('拒绝') || t.includes('超过') || t.includes('过大'));
    await dialogCase('T8_invalid_utf8', { paste: winPath('invalid.txt') }, t => !t.includes('error: API') && !t.includes('cancelled'));

    const shot = await cdp('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(EVID, 'r2-03-file-dialog.png'), Buffer.from(shot.data, 'base64'));
    rec('screenshot', { path: join(EVID, 'r2-03-file-dialog.png') });
    ws.close();
  } catch (e) { rec('dialog_error', { error: String(e) }); }
  finally {
    if (!app.killed) app.kill('SIGTERM');
    if (!vite.killed) vite.kill('SIGTERM');
    writeFileSync(join(PROJ, 'CDP.flag'), '');
    setTimeout(() => process.exit(0), 1500);
  }
})();
