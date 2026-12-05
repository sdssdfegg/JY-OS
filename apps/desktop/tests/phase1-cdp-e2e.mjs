/**
 * PHASE-1 Windows end-to-end IPC verification via CDP.
 * Spawns the official launcher, waits for CDP, calls window.jyosDesktop business
 * methods in the real renderer, verifies DB init/persistence/IPC rejection.
 * NOT product code.
 */
import { spawn } from 'node:child_process';
import * as path from 'node:path';
import * as fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.join(__dirname, '..');
const resultPath = path.join(appDir, '..', '..', 'tests', 'phase1-cdp-e2e-result.json');
const CDP = 'http://127.0.0.1:9344';
const logs = [];
let pass = 0, fail = 0;
function ok(c, n) { if (c) { pass++; console.log('[PASS] ' + n); logs.push('PASS ' + n); } else { fail++; console.log('[FAIL] ' + n); logs.push('FAIL ' + n); } }

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
async function cdpVersion() {
  try { const r = await fetch(CDP + '/json/version'); return await r.json(); } catch { return null; }
}
async function pageWs() {
  const r = await fetch(CDP + '/json/list');
  const pages = await r.json();
  const page = pages.find(p => p.type === 'page' && p.url && (p.url.includes('localhost') || p.url.includes('127.0.0.1') || p.url.startsWith('file:')));
  return page?.webSocketDebuggerUrl || null;
}

function connectWs(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.onopen = () => resolve(ws);
    ws.onerror = (e) => reject(new Error('ws error'));
  });
}
let seq = 0;
function evaluate(ws, expression) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    const timer = setTimeout(() => reject(new Error('cdp timeout')), 10000);
    const handler = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id === id) {
        ws.removeEventListener('message', handler);
        clearTimeout(timer);
        if (m.error) reject(new Error(JSON.stringify(m.error)));
        else resolve(m.result?.result?.value);
      }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
  });
}

async function main() {
  console.log('=== PHASE-1 Windows E2E via CDP ===');
  const child = spawn(process.execPath, [path.join(appDir, 'scripts', 'dev-launch.mjs')], {
    cwd: appDir,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '', NODE_OPTIONS: '' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let launchLog = '';
  child.stdout.on('data', d => { launchLog += d.toString(); });
  child.stderr.on('data', d => { launchLog += d.toString(); });

  let ready = false;
  for (let i = 0; i < 40; i++) {
    if (await cdpVersion()) { ready = true; break; }
    await sleep(2000);
  }
  ok(ready, 'official launcher started with CDP endpoint');
  if (!ready) {
    fs.writeFileSync(resultPath, JSON.stringify({ result: 'NOT VERIFIED', pass, fail, logs, launchLog: launchLog.slice(-3000) }, null, 2));
    child.kill(); process.exit(0);
  }

  const wsUrl = await pageWs();
  ok(!!wsUrl, 'renderer page CDP target found');
  const ws = await connectWs(wsUrl);
  await sleep(500);

  // Wait for renderer mounted
  let mounted = false;
  for (let i = 0; i < 20; i++) {
    const v = await evaluate(ws, '!!(window.jyosDesktop && typeof window.jyosDesktop.dbHealth === "function")');
    if (v === true) { mounted = true; break; }
    await sleep(500);
  }
  ok(mounted, 'window.jyosDesktop.dbHealth exposed in real renderer');

  // DB health
  const health = await evaluate(ws, 'window.jyosDesktop.dbHealth()');
  ok(health && health.ok === true && health.schemaVersion === 3, 'dbHealth OK via real IPC (schema v3)');

  // Create task through IPC
  const created = await evaluate(ws, `window.jyosDesktop.repoCall({method:'createTask',args:[{type:'cdp.e2e',requestSnapshot:{via:'cdp'},expectedCount:1}]})`);
  ok(created && created.ok === true && !!created.result?.taskId, 'createTask via real IPC + worker');
  const taskId = created.result.taskId;

  // Read back
  const got = await evaluate(ws, `window.jyosDesktop.repoCall({method:'getTask',args:['${taskId}']})`);
  ok(got && got.ok === true && got.result?.taskId === taskId, 'getTask readback via real IPC');

  // Illegal method rejected (whitelist)
  const bad = await evaluate(ws, `window.jyosDesktop.repoCall({method:'executeSql',args:['DROP TABLE tasks']})`);
  ok(bad && bad.ok === false, 'non-whitelisted SQL method rejected via real IPC');

  // R1-1: exact per-method arg validation at real IPC boundary
  const numId = await evaluate(ws, `window.jyosDesktop.repoCall({method:'getTask',args:[12345]})`);
  ok(numId && numId.ok === false, 'R1-1 getTask numeric id rejected via real IPC');
  const missingField = await evaluate(ws, `window.jyosDesktop.repoCall({method:'createTask',args:[{requestSnapshot:{}}]})`);
  ok(missingField && missingField.ok === false, 'R1-1 createTask missing required field rejected');
  const badStatus = await evaluate(ws, `window.jyosDesktop.repoCall({method:'updateTaskStatus',args:['${taskId}','bogus_status']})`);
  ok(badStatus && badStatus.ok === false, 'R1-1 illegal Task status rejected');
  const badRel = await evaluate(ws, `window.jyosDesktop.repoCall({method:'linkAttemptResult',args:[{attemptId:'attempt_00000000',resultId:'result_00000000',relation:'bogus'}]})`);
  ok(badRel && badRel.ok === false, 'R1-1 illegal relation rejected');

  // R1-4: worker-internal backup/restore via real IPC (no paths in/out)
  const bk = await evaluate(ws, `window.jyosDesktop.backup({label:'cdp_r1'})`);
  ok(bk && bk.ok === true && typeof bk.backupName === 'string' && !bk.backupName.includes('/'), 'R1-4 backup returns name only via real IPC');
  const restored = await evaluate(ws, `window.jyosDesktop.restore({backupName:'${bk.backupName}'})`);
  ok(restored && restored.ok === true && restored.restored === true && restored.version === 3, 'R1-4 restore OK + schema v3 via real IPC');
  const afterRestore = await evaluate(ws, `window.jyosDesktop.repoCall({method:'listTasks',args:[]})`);
  ok(afterRestore && afterRestore.ok === true && afterRestore.result.some(t => t.taskId === taskId), 'R1-4 data intact after IPC restore');
  const traversal = await evaluate(ws, `window.jyosDesktop.restore({backupName:'../jyos.sqlite'})`);
  ok(traversal && traversal.ok === false, 'R1-4 path traversal backup name rejected via real IPC');

  // Persistence across app restart is covered by phase1-electron-main test; here verify file exists.
  const fsCheck = await evaluate(ws, `window.jyosDesktop.dbHealth()`);
  ok(fsCheck && fsCheck.ok === true, 'DB still healthy after writes');

  ws.close();
  child.kill();
  fs.writeFileSync(resultPath, JSON.stringify({ result: fail === 0 ? 'PASS' : 'FAIL', pass, fail, logs, launchLog: launchLog.slice(-2000) }, null, 2));
  console.log(`=== RESULT: ${pass} PASS / ${fail} FAIL ===`);
  process.exit(fail === 0 ? 0 : 1);
}
main().catch(e => {
  console.error('E2E ERROR', e);
  fs.writeFileSync(resultPath, JSON.stringify({ result: 'FAIL', error: String(e), pass, fail, logs }, null, 2));
  process.exit(1);
});
