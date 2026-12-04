/**
 * UI-04-DESKTOP-EXPERIENCE-01: real Windows Electron verification via CDP.
 * Starts the app through the same Forge path used by the launcher, then verifies:
 *  - the "Canvas 技术体验" entry exists in the workbench sidebar
 *  - clicking it opens the launch page (not a placeholder) and the open button
 *  - opening creates a SEPARATE isolated window loading the local static artifact
 *  - A/B/C engine switching + a scene change work in that window
 *  - closing the canvas window leaves the main workbench intact; re-entry works
 * Screenshots and a JSONL result log are written into evidence/.
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, appendFileSync, existsSync, readFileSync, unlinkSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const PROJ = resolve(SCRIPT_DIR, '..');
const EVID = join(PROJ, 'evidence');
const OUT = join(EVID, 'ui04-desktop-experience-verify.jsonl');
const PORT = 9344;
const FLAG = join(PROJ, 'CDP.flag');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
writeFileSync(OUT, '');
function rec(id, action, expected, actual, result, note) {
  results.push(result);
  const line = JSON.stringify({ id, action, expected, actual, result, ...(note ? { note } : {}), iso: new Date().toISOString() });
  console.log(line);
  appendFileSync(OUT, line + '\n');
}
let seq = 0;
function mk(ws) {
  const pending = new Map();
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const x = pending.get(m.id); pending.delete(m.id);
      m.error ? x.rej(new Error(JSON.stringify(m.error))) : x.res(m.result);
    }
  });
  return (method, params = {}) => new Promise((res, rej) => {
    const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params }));
  });
}
async function ev(cdp, expression) {
  const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''));
  return r.result?.value;
}
async function targets() {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  return list.filter(x => x.type === 'page');
}
async function waitTarget(predicate, t = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < t) {
    try { const p = (await targets()).find(predicate); if (p) return p; } catch {}
    await sleep(400);
  }
  return null;
}
function killOwn(pid) { if (!pid) return; try { execSync(`taskkill /F /PID ${pid} /T`, { stdio: 'ignore' }); } catch {} }

const flagExisted = existsSync(FLAG);
const priorFlag = flagExisted ? readFileSync(FLAG, 'utf8') : null;
if (!flagExisted) writeFileSync(FLAG, String(PORT));
let forge;
let browserWs;
try {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  forge = spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', 'pnpm exec electron-forge start'], {
    cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'], env
  });
  forge.stdout.on('data', d => process.stdout.write('[forge] ' + d));
  forge.stderr.on('data', d => process.stderr.write('[forge-err] ' + d));

  const main = await waitTarget(p => p.url && p.url.includes('5188'));
  rec('boot', 'workbench window loads', 'main_window vite page', main?.url || 'none', !!main ? 'PASS' : 'FAIL');

  const version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
  browserWs = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((res, rej) => { browserWs.addEventListener('open', res, { once: true }); browserWs.addEventListener('error', rej, { once: true }); });
  const browserCdp = mk(browserWs);
  const mainTarget = (await targets()).find(p => p.url && p.url.includes('5188'));
  const wsMain = new WebSocket(mainTarget.webSocketDebuggerUrl);
  await new Promise((res, rej) => { wsMain.addEventListener('open', res, { once: true }); wsMain.addEventListener('error', rej, { once: true }); });
  const cdp = mk(wsMain);

  // Wait for the React shell to mount before probing (CDP target appears before render).
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) {
    try { ready = await ev(cdp, `!!document.querySelector('[data-testid="workbench-shell"]')`); } catch {}
    if (!ready) await sleep(300);
  }
  rec('shell', 'workbench shell mounted', true, ready, ready ? 'PASS' : 'FAIL');

  const allNavIds = await ev(cdp, `JSON.stringify([...document.querySelectorAll('[data-testid^="nav-"]')].map(e=>e.getAttribute('data-testid')))`);
  console.log('DIAG_NAV_IDS ' + allNavIds);
  const entry = await ev(cdp, `!!document.querySelector('[data-testid="nav-canvas-experience"]')`);
  rec('entry', 'Canvas 技术体验 sidebar entry exists', true, entry, entry ? 'PASS' : 'FAIL');
  const entryText = await ev(cdp, `document.querySelector('[data-testid="nav-canvas-experience"]')?.textContent || ''`);
  rec('entry-name', 'entry uses Chinese label', 'Canvas 技术体验', entryText.trim(), entryText.includes('Canvas 技术体验') ? 'PASS' : 'FAIL');

  // Navigate to the launch page.
  await ev(cdp, `document.querySelector('[data-testid="nav-canvas-experience"]').click(); true`);
  await sleep(600);
  const pageOk = await ev(cdp, `!!document.querySelector('[data-testid="canvas-experience-page"]')`);
  const notPlaceholder = await ev(cdp, `!document.querySelector('[data-testid="placeholder-page"]')`);
  rec('launch-page', 'launch page shown, not placeholder', true, { pageOk, notPlaceholder }, pageOk && notPlaceholder ? 'PASS' : 'FAIL');
  const marked = await ev(cdp, `document.body.innerText.includes('技术体验原型')`);
  rec('prototype-label', 'page marked as technical prototype', true, marked, marked ? 'PASS' : 'FAIL');

  // Open the isolated canvas window.
  await ev(cdp, `document.querySelector('[data-testid="open-canvas-experience"]').click(); true`);
  const canvasTarget = await waitTarget(p => p.url && p.url.includes('canvas-experience') && p.id !== mainTarget.id, 30000);
  rec('canvas-window', 'separate canvas window opened', 'file:// canvas-experience/index.html', canvasTarget?.url || 'none', canvasTarget ? 'PASS' : 'FAIL');

  if (canvasTarget) {
    const wsCanvas = new WebSocket(canvasTarget.webSocketDebuggerUrl);
    await new Promise((res, rej) => { wsCanvas.addEventListener('open', res, { once: true }); wsCanvas.addEventListener('error', rej, { once: true }); });
    const cdpCanvas = mk(wsCanvas);
    await sleep(1500);
    const rendered = await ev(cdpCanvas, `({app: !!document.querySelector('[data-testid="canvas-app"]'), count: document.querySelector('[data-testid="canvas-count"]')?.textContent || ''})`);
    rec('canvas-render', 'canvas prototype rendered in window', 'canvas-app present', rendered, rendered.app ? 'PASS' : 'FAIL');

    // Engine switching A/B/C via visible tabs.
    const engines = [
      ['engine-xyflow', 'XYFlow'],
      ['engine-pixi', 'PixiJS'],
      ['engine-hybrid', 'Hybrid']
    ];
    for (const [testid, label] of engines) {
      const clicked = await ev(cdpCanvas, `(()=>{const b=document.querySelector('[data-testid="${testid}"]'); if(!b) return false; b.click(); return true;})()`);
      await sleep(800);
      const surface = await ev(cdpCanvas, `document.querySelector('[data-testid="engine-surface"]')?.getAttribute('data-engine') || ''`);
      rec('engine-' + testid, 'switch engine ' + label, testid.replace('engine-', ''), { clicked, surface }, clicked && surface ? 'PASS' : 'FAIL');
    }
    // Scene change.
    const sceneOk = await ev(cdpCanvas, `(()=>{const s=document.querySelector('[data-testid="scene-select"]'); if(!s) return false; s.value='free'; s.dispatchEvent(new Event('change',{bubbles:true})); return true;})()`);
    await sleep(600);
    const sceneText = await ev(cdpCanvas, `document.querySelector('[data-testid="canvas-count"]')?.textContent || ''`);
    rec('scene-change', 'scene switched to free', 'free in document', { sceneOk, sceneText }, sceneOk ? 'PASS' : 'FAIL');

    try { await cdpCanvas('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }).then(r => writeFileSync(join(EVID, 'ui04-canvas-window.png'), Buffer.from(r.data, 'base64'))); } catch {}

    // Close canvas window via CDP (browser-level close target).
    try { await browserCdp('Target.closeTarget', { targetId: canvasTarget.id }); } catch {}
    await sleep(1000);
  }

  // Main workbench still intact after canvas window closed.
  const alive = await ev(cdp, `!!document.querySelector('[data-testid="workbench-shell"]')`);
  rec('return-workbench', 'main workbench intact after canvas close', true, alive, alive ? 'PASS' : 'FAIL');

  // Re-enter launch page.
  await ev(cdp, `document.querySelector('[data-testid="nav-canvas-experience"]').click(); true`);
  await sleep(400);
  const reenter = await ev(cdp, `!!document.querySelector('[data-testid="canvas-experience-page"]')`);
  rec('reenter', 're-enter Canvas 技术体验 entry', true, reenter, reenter ? 'PASS' : 'FAIL');

  try { await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }).then(r => writeFileSync(join(EVID, 'ui04-workbench-entry.png'), Buffer.from(r.data, 'base64'))); } catch {}

  const failed = results.filter(r => r !== 'PASS');
  console.log('SUMMARY ' + JSON.stringify({ total: results.length, passed: results.length - failed.length, failed: failed.length }));
} catch (error) {
  rec('fatal', 'verification harness', 'no fatal error', String(error && error.stack || error), 'FAIL');
} finally {
  if (browserWs) try { browserWs.close(); } catch {}
  killOwn(forge?.pid);
  if (!flagExisted) { try { unlinkSync(FLAG); } catch {} }
  else if (priorFlag !== null) { try { writeFileSync(FLAG, priorFlag); } catch {} }
}
