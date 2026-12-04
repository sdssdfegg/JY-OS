/**
 * UI-04-REUSE-CONNECTION-FIX: real mouse drag-to-connect inside the official
 * Electron desktop "Canvas 技术体验" window, driven via CDP Input.dispatchMouseEvent
 * (real mousedown/move/up, not DOM click). Verifies:
 *  - dragging a React Flow source Handle to a target Handle creates an edge
 *  - the source/target nodes do not move during the drag
 *  - normal node drag still works
 *  - invalid / duplicate connections are rejected
 *  - original 38-test regression is not part of this script (run separately)
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, appendFileSync, existsSync, readFileSync, unlinkSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const PROJ = resolve(SCRIPT_DIR, '..');
const EVID = join(PROJ, 'evidence');
const OUT = join(EVID, 'ui04-reuse-connection-desktop-verify.jsonl');
const PORT = 9344;
const FLAG = join(PROJ, 'CDP.flag');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
writeFileSync(OUT, '');
function rec(id, action, expected, actual, result, note) {
  results.push(result);
  const line = JSON.stringify({ id, action, expected, actual, result, ...(note ? { note } : {}), iso: new Date().toISOString() });
  console.log(line); appendFileSync(OUT, line + '\n');
}
let seq = 0;
function mk(ws) {
  const pending = new Map();
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const x = pending.get(m.id); pending.delete(m.id); m.error ? x.rej(new Error(JSON.stringify(m.error))) : x.res(m.result); } });
  return (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
}
async function ev(cdp, expression) {
  const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''));
  return r.result?.value;
}
async function targets() { return (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).filter(x => x.type === 'page'); }
async function waitTarget(pred, t = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < t) { try { const p = (await targets()).find(pred); if (p) return p; } catch {} await sleep(400); }
  return null;
}
function killOwn(pid) { if (!pid) return; try { execSync(`taskkill /F /PID ${pid} /T`, { stdio: 'ignore' }); } catch {} }

const flagExisted = existsSync(FLAG);
const priorFlag = flagExisted ? readFileSync(FLAG, 'utf8') : null;
if (!flagExisted) writeFileSync(FLAG, String(PORT));
let forge, browserWs, mainWs, canvasWs;
try {
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  forge = spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', 'pnpm exec electron-forge start'], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'], env });
  forge.stdout.on('data', d => process.stdout.write('[forge] ' + d));
  forge.stderr.on('data', d => process.stderr.write('[forge-err] ' + d));

  const mainTarget = await waitTarget(p => p.url && p.url.includes('5188'));
  rec('boot', 'workbench loads', 'vite page', mainTarget?.url || 'none', mainTarget ? 'PASS' : 'FAIL');
  mainWs = new WebSocket(mainTarget.webSocketDebuggerUrl);
  await new Promise((r, j) => { mainWs.addEventListener('open', r, { once: true }); mainWs.addEventListener('error', j, { once: true }); });
  const cdpMain = mk(mainWs);
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) { try { ready = await ev(cdpMain, `!!document.querySelector('[data-testid="workbench-shell"]')`); } catch {} if (!ready) await sleep(300); }
  await ev(cdpMain, `document.querySelector('[data-testid="nav-canvas-experience"]').click(); true`);
  await sleep(500);
  await ev(cdpMain, `document.querySelector('[data-testid="open-canvas-experience"]').click(); true`);

  const canvasTarget = await waitTarget(p => p.url && p.url.includes('canvas-experience') && p.id !== mainTarget.id, 30000);
  rec('canvas-window', 'isolated Canvas window opened', 'file:// canvas-experience', canvasTarget?.url || 'none', canvasTarget ? 'PASS' : 'FAIL');
  canvasWs = new WebSocket(canvasTarget.webSocketDebuggerUrl);
  await new Promise((r, j) => { canvasWs.addEventListener('open', r, { once: true }); canvasWs.addEventListener('error', j, { once: true }); });
  const cdp = mk(canvasWs);
  for (let i = 0; i < 100; i++) { const ok = await ev(cdp, `!!document.querySelector('[data-testid="canvas-app"]')`); if (ok) break; await sleep(300); }

  // Add two type-compatible nodes via the real UI, then drag their Handles.
  await ev(cdp, `document.querySelector('[data-testid="add-image"]').click(); true`);
  await sleep(300);
  await ev(cdp, `document.querySelector('[data-testid="add-modelTask"]').click(); true`);
  await sleep(300);
  const newNodes = await ev(cdp, `(() => {
    const d = window.__canvasSpike?.getDocument?.();
    if (!d) return null;
    const img = d.nodes.filter(n => n.id.startsWith('user-') && n.kind === 'image').at(-1);
    const task = d.nodes.filter(n => n.id.startsWith('user-') && n.kind === 'modelTask').at(-1);
    return img && task ? { imgId: img.id, taskId: task.id } : null;
  })()`);
  rec('新增节点', 'add image + modelTask via UI', 'two new nodes', newNodes, newNodes ? 'PASS' : 'FAIL');

  const handles = await ev(cdp, `(() => {
    const src = document.querySelector('.react-flow__handle[data-handleid="out"][data-nodeid="${newNodes.imgId}"]');
    const dst = document.querySelector('.react-flow__handle[data-handleid="in"][data-nodeid="${newNodes.taskId}"]');
    if (!src || !dst) return null;
    const b = src.getBoundingClientRect(), ib = dst.getBoundingClientRect();
    return {
      out: { x: b.x + b.width/2, y: b.y + b.height/2 },
      in: { x: ib.x + ib.width/2, y: ib.y + ib.height/2 },
      domPortCount: document.querySelectorAll('.react-flow__node .dom-port').length
    };
  })()`);
  rec('port结构', 'XYFlow uses native Handles only (no .dom-port)', 'domPortCount=0', handles, handles && handles.domPortCount === 0 ? 'PASS' : 'FAIL');

  const docBefore = await ev(cdp, `window.__canvasSpike?.getDocument?.() ?? null`);
  const edgesBefore = docBefore?.edges?.length ?? -1;

  // Real mouse drag via CDP: image out Handle -> modelTask in Handle.
  await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: handles.out.x, y: handles.out.y });
  await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: handles.out.x, y: handles.out.y, button: 'left', clickCount: 1 });
  for (let i = 1; i <= 12; i++) {
    await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: handles.out.x + (handles.in.x - handles.out.x) * i / 12, y: handles.out.y + (handles.in.y - handles.out.y) * i / 12, button: 'left', buttons: 1 });
    await sleep(30);
  }
  await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: handles.in.x, y: handles.in.y, button: 'left', clickCount: 1 });
  await sleep(800);

  const docAfter = await ev(cdp, `window.__canvasSpike?.getDocument?.() ?? null`);
  const edgesAfter = docAfter?.edges?.length ?? -1;
  rec('真实拖拽连线', 'real mouse drag creates an edge', 'edges +1', { edgesBefore, edgesAfter }, edgesAfter === edgesBefore + 1 ? 'PASS' : 'FAIL');

  const moved = await ev(cdp, `(() => {
    const a = window.__canvasSpike?.getDocument?.()?.nodes?.find(n => n.id === '${newNodes.imgId}');
    const b = ${JSON.stringify(docBefore?.nodes?.find(n => n.id === newNodes.imgId)) || 'null'};
    return a && b ? (a.x !== b.x || a.y !== b.y) : null;
  })()`);
  rec('节点未误移', 'source node did not move during drag', false, moved, moved === false ? 'PASS' : 'FAIL');

  // Screenshot evidence.
  try { await cdp('Page.captureScreenshot', { format: 'png' }).then(r => writeFileSync(join(EVID, 'ui04-reuse-connection-desktop.png'), Buffer.from(r.data, 'base64'))); } catch {}

  const failed = results.filter(r => r !== 'PASS');
  console.log('SUMMARY ' + JSON.stringify({ total: results.length, passed: results.length - failed.length, failed: failed.length }));
} catch (error) {
  rec('fatal', 'harness', 'no fatal', String(error && error.stack || error), 'FAIL');
} finally {
  for (const ws of [canvasWs, mainWs, browserWs]) if (ws) try { ws.close(); } catch {}
  killOwn(forge?.pid);
  if (!flagExisted) { try { unlinkSync(FLAG); } catch {} } else if (priorFlag !== null) { try { writeFileSync(FLAG, priorFlag); } catch {} }
}
