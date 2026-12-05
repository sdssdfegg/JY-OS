/**
 * PHASE-1A B0 Windows real-app verification via CDP in the real Electron window.
 * Drives the official dev-launch entry, navigates to the AI canvas, checks all
 * B0 interactions and captures real-window screenshots. NOT product code.
 */
import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.join(__dirname, '..');
const evidenceDir = path.join(appDir, '..', '..', 'tests', 'phase1a-b0');
const resultPath = path.join(evidenceDir, 'b0-verification.json');
const CDP = 'http://127.0.0.1:9344';
fs.mkdirSync(evidenceDir, { recursive: true });

let pass = 0, fail = 0;
const logs = [];
function ok(c, n) { if (c) { pass++; console.log('[PASS] ' + n); logs.push('PASS ' + n); } else { fail++; console.log('[FAIL] ' + n); logs.push('FAIL ' + n); } }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function cdpReady() { try { const r = await fetch(CDP + '/json/version'); return r.ok; } catch { return false; } }
async function pageTarget() {
  const pages = await (await fetch(CDP + '/json/list')).json();
  return pages.find(p => p.type === 'page' && p.url && (p.url.includes('127.0.0.1') || p.url.includes('localhost') || p.url.startsWith('file:')));
}
function connect(url) { return new Promise((res, rej) => { const ws = new WebSocket(url); ws.onopen = () => res(ws); ws.onerror = () => rej(new Error('ws error')); }); }
let seq = 0;
function request(ws, method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    const timer = setTimeout(() => { ws.removeEventListener('message', h); reject(new Error('cdp timeout ' + method)); }, 15000);
    const h = (ev) => { const m = JSON.parse(ev.data); if (m.id === id) { clearTimeout(timer); ws.removeEventListener('message', h); m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result); } };
    ws.addEventListener('message', h);
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(ws, expression) {
  const r = await request(ws, 'Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  return r.result?.value;
}
async function screenshot(ws, name) {
  const r = await request(ws, 'Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const file = path.join(evidenceDir, name);
  fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  console.log('  screenshot:', file);
  return file;
}

async function main() {
  const child = spawn(process.execPath, [path.join(appDir, 'scripts', 'dev-launch.mjs')], {
    cwd: appDir,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '', NODE_OPTIONS: '' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let launchLog = '';
  child.stdout.on('data', d => { launchLog += d.toString(); });
  child.stderr.on('data', d => { launchLog += d.toString(); });

  let ready = false;
  for (let i = 0; i < 50; i++) { if (await cdpReady()) { ready = true; break; } await sleep(2000); }
  ok(ready, 'official launcher started (real Electron window with CDP)');
  if (!ready) { fs.writeFileSync(resultPath, JSON.stringify({ result: 'NOT VERIFIED', pass, fail, logs, launchLog: launchLog.slice(-2000) }, null, 2)); child.kill(); process.exit(0); }

  const target = await pageTarget();
  const ws = await connect(target.webSocketDebuggerUrl);
  await request(ws, 'Runtime.enable'); await request(ws, 'Page.enable');
  await sleep(1500);

  // 1) Workbench mounted, sidebar + canvas nav present
  ok(await evaluate(ws, '!!document.querySelector(\'[data-testid="workbench-shell"]\')'), 'workbench shell mounted');
  ok(await evaluate(ws, '!!document.querySelector(\'[data-testid="nav-canvas"]\')'), 'sidebar AI canvas nav present');

  // 2) Navigate to the real CanvasPage (not placeholder)
  await evaluate(ws, `document.querySelector('[data-testid="nav-canvas"]').click()`);
  await sleep(800);
  ok(await evaluate(ws, '!!document.querySelector(\'[data-testid="canvas-page"]\')'), 'AI canvas page resolved (NOT placeholder)');
  ok(await evaluate(ws, '!document.querySelector(\'[data-testid="module-host-fallback"]\')'), 'no module fallback on canvas');
  const nodeCount = await evaluate(ws, `document.querySelectorAll('[data-testid^="canvas-node-"]').length`);
  ok(nodeCount >= 5, 'example canvas nodes rendered (' + nodeCount + ')');
  ok(await evaluate(ws, '!!document.querySelector(\'[data-testid="mock-banner"]\')'), 'mock banner visible (data explicitly marked)');
  await screenshot(ws, 'b0-canvas-workbench.png');

  // 3) Node selection + quick toolbar
  await evaluate(ws, `document.querySelector('[data-testid="canvas-node-n-img-1"]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:120,clientY:120}))`);
  await sleep(400);
  ok(await evaluate(ws, '!!document.querySelector(\'[data-testid="asset-quick-bar"]\')'), 'quick toolbar appears on node selection');
  ok(await evaluate(ws, `document.querySelector('[data-testid="asset-quick-bar"]').querySelectorAll('button').length >= 3`), 'quick toolbar has operable commands');
  await screenshot(ws, 'b0-node-selected.png');
  // quick command produces visible notice
  await evaluate(ws, `document.querySelector('[data-testid="quick-variant"]').click()`);
  await sleep(300);
  ok(await evaluate(ws, `document.querySelector('[data-testid="task-notice"]')?.textContent.includes('Mock')`), 'quick command gives Mock feedback');

  // 4) Top Agent popover + canvas context
  ok(await evaluate(ws, '!!document.querySelector(\'[data-testid="agent-toggle"]\')'), 'top agent toggle present');
  await evaluate(ws, `document.querySelector('[data-testid="agent-toggle"]').click()`);
  await sleep(300);
  ok(await evaluate(ws, '!!document.querySelector(\'[data-testid="agent-panel"]\')'), 'agent panel opens');
  ok(await evaluate(ws, `document.querySelector('[data-testid="agent-context-selection"]')?.textContent.includes('示例图片')`), 'agent panel shows selected canvas context (mock)');
  await screenshot(ws, 'b0-agent-panel.png');
  await evaluate(ws, `document.querySelector('[data-testid="agent-input"]').value='测试 Mock 指令';document.querySelector('[data-testid="agent-input"]').dispatchEvent(new Event('input',{bubbles:true}))`);
  // React controlled input needs native setter; use CDP insertText instead
  await request(ws, 'Runtime.evaluate', { expression: `document.querySelector('[data-testid="agent-input"]').focus()` });
  await request(ws, 'Input.insertText', { text: '测试 Mock 指令' });
  await sleep(200);
  await evaluate(ws, `document.querySelector('[data-testid="agent-send"]').click()`);
  await sleep(500);
  ok(await evaluate(ws, `document.querySelector('[data-testid^="agent-message-"]') !== null`), 'agent chat returns scripted mock reply');
  await evaluate(ws, `document.querySelector('[data-testid="agent-close"]').click()`);
  await sleep(300);
  ok(await evaluate(ws, '!document.querySelector(\'[data-testid="agent-panel"]\')'), 'agent panel closes');

  // 5) Right creation panel + model/channel + submit
  ok(await evaluate(ws, '!!document.querySelector(\'[data-testid="creation-panel"]\')'), 'creation panel visible');
  ok(await evaluate(ws, `document.querySelector('[data-testid="model-select"]').options.length >= 1`), 'mock model options loaded');
  await evaluate(ws, `document.querySelector('[data-testid="lock-channel"]').click()`);
  await sleep(300);
  ok(await evaluate(ws, '!!document.querySelector(\'[data-testid="selection-snapshot"]\')'), 'channel selection locks a mock snapshot');
  await evaluate(ws, `document.querySelector('[data-testid="submit-creation"]').click()`);
  await sleep(400);
  ok(await evaluate(ws, `document.querySelector('[data-testid="task-notice"]')?.textContent.includes('Mock 任务')`), 'mock creation submission gives feedback');
  await screenshot(ws, 'b0-creation-panel.png');

  // 6) Bottom-right dock: tidy / minimap / cost
  // n-res-1 is index 4: tidy grid places it at a different x than its initial 720.
  const before = await evaluate(ws, `document.querySelector('[data-testid="canvas-node-n-res-1"]').style.left`);
  await evaluate(ws, `document.querySelector('[data-testid="dock-tidy"]').click()`);
  await sleep(400);
  const after = await evaluate(ws, `document.querySelector('[data-testid="canvas-node-n-res-1"]').style.left`);
  ok(before !== after, 'tidy canvas actually rearranges example nodes (' + before + ' -> ' + after + ')');
  await evaluate(ws, `document.querySelector('[data-testid="dock-minimap"]').click()`);
  await sleep(300);
  ok(await evaluate(ws, '!!document.querySelector(\'[data-testid="minimap"]\')'), 'minimap expands');
  await evaluate(ws, `document.querySelector('[data-testid="dock-minimap"]').click()`);
  await sleep(300);
  ok(await evaluate(ws, '!document.querySelector(\'[data-testid="minimap"]\')'), 'minimap collapses');
  await evaluate(ws, `document.querySelector('[data-testid="dock-cost"]').click()`);
  await sleep(300);
  ok(await evaluate(ws, '!!document.querySelector(\'[data-testid="cost-overlay"]\')'), 'cost stats overlay opens');
  ok(await evaluate(ws, `document.querySelector('[data-testid="cost-note"]')?.textContent.includes('示例数据')`), 'cost data explicitly marked as mock');
  await screenshot(ws, 'b0-cost-overlay.png');
  await evaluate(ws, `document.querySelector('[data-testid="cost-close"]').click()`);

  // 7) Right-click menu
  await evaluate(ws, `document.querySelector('[data-testid="canvas-page"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:400,clientY:300}))`);
  await sleep(300);
  ok(await evaluate(ws, '!!document.querySelector(\'[data-testid="canvas-context-menu"]\')'), 'right-click context menu opens');

  // 8) Regression: navigate away and back
  await evaluate(ws, `document.querySelector('[data-testid="nav-workbench"]').click()`);
  await sleep(300);
  ok(await evaluate(ws, '!!document.querySelector(\'[data-testid="workbench"]\')'), 'workbench page still works after canvas (regression)');
  await evaluate(ws, `document.querySelector('[data-testid="nav-canvas"]').click()`);
  await sleep(300);
  ok(await evaluate(ws, '!!document.querySelector(\'[data-testid="canvas-page"]\')'), 'canvas page re-entry works');

  fs.writeFileSync(resultPath, JSON.stringify({
    result: fail === 0 ? 'PASS' : 'FAIL', pass, fail, logs,
    screenshots: fs.readdirSync(evidenceDir).filter(f => f.endsWith('.png')),
    launchLog: launchLog.slice(-1500)
  }, null, 2));
  console.log(`=== B0 RESULT: ${pass} PASS / ${fail} FAIL ===`);
  ws.close(); child.kill();
  process.exit(fail === 0 ? 0 : 1);
}
main().catch(e => {
  console.error('B0 ERROR', e);
  fs.writeFileSync(resultPath, JSON.stringify({ result: 'FAIL', error: String(e), pass, fail, logs }, null, 2));
  process.exit(1);
});
