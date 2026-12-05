/**
 * PHASE-1 Electron main-process integration: fork the PRODUCTION-BUILT db-worker.cjs
 * via utilityProcess, exercise DB + repo through the same controlled channel,
 * quit worker, respawn, verify persistence. NOT product code.
 */
const path = require('node:path');
const fs = require('node:fs');
const { app, utilityProcess } = require('electron');

const root = __dirname;
const workerEntry = path.join(root, '..', '.vite', 'build', 'db-worker.cjs');
const userData = path.join(root, '..', '..', '..', 'tests', 'phase1-electron-data');
const resultPath = path.join(root, '..', '..', '..', 'tests', 'phase1-electron-main-result.json');
const logs = [];
let pass = 0, fail = 0;
function ok(c, n) { if (c) { pass++; console.log('[PASS] ' + n); logs.push('PASS ' + n); } else { fail++; console.log('[FAIL] ' + n); logs.push('FAIL ' + n); } }

function spawnWorker() {
  return utilityProcess.fork(workerEntry, [], {
    cwd: path.dirname(workerEntry),
    env: { ...process.env, JYOS_USER_DATA: userData }
  });
}
function call(child, id, op, payload) {
  return new Promise((resolve, reject) => {
    const handler = (raw) => {
      const m = raw;
      if (m.id !== id) return;
      child.off('message', handler);
      m.ok ? resolve(m.result) : reject(new Error(m.error));
    };
    child.on('message', handler);
    child.postMessage({ id, op, payload });
    setTimeout(() => { child.off('message', handler); reject(new Error('timeout ' + op)); }, 10000);
  });
}

async function run() {
  console.log('worker entry:', workerEntry, 'exists=', fs.existsSync(workerEntry));
  ok(fs.existsSync(workerEntry), 'production-built db-worker.cjs exists');

  // Clean prior data for deterministic run
  fs.rmSync(userData, { recursive: true, force: true });

  // --- session 1 ---
  let child = spawnWorker();
  await new Promise(r => child.once('message', r)); // ready
  const v = await call(child, 's1-open', 'open');
  ok(v.version === 3, 'worker open: schema version 3');
  ok(fs.existsSync(path.join(userData, 'jyos-data', 'jyos.sqlite')), 'DB file created in userData');
  const t = await call(child, 's1-task', 'repo', { method: 'createTask', args: [{ type: 'persistence.test', requestSnapshot: { n: 1 }, expectedCount: 1 }] });
  ok(!!t.taskId, 'createTask via worker');
  await call(child, 's1-close', 'shutdown');
  await new Promise(r => child.once('exit', r));

  // --- session 2 (restart, persistence check) ---
  child = spawnWorker();
  await new Promise(r => child.once('message', r));
  await call(child, 's2-open', 'open');
  const tasks = await call(child, 's2-list', 'repo', { method: 'listTasks', args: [] });
  ok(tasks.some(x => x.taskId === t.taskId), 'data persists after worker restart');
  const integ = await call(child, 's2-integ', 'integrity');
  ok(integ.ok === true, 'integrity ok after restart');
  await call(child, 's2-close', 'shutdown');
  await new Promise(r => child.once('exit', r));

  fs.writeFileSync(resultPath, JSON.stringify({ result: fail === 0 ? 'PASS' : 'FAIL', pass, fail, logs }, null, 2));
  console.log('=== RESULT: ' + pass + ' PASS / ' + fail + ' FAIL ===');
  app.quit();
}

app.whenReady().then(() => { run().catch(e => { console.error('TEST ERROR', e); fs.writeFileSync(resultPath, JSON.stringify({ result: 'FAIL', error: String(e), logs }, null, 2)); app.quit(); }); });
