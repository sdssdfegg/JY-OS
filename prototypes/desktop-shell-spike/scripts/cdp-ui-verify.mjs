/**
 * R1-02/R1-04/R1-05 automation — CDP-driven UI verification + startup + memory.
 * Uses Node 24 built-in WebSocket. NOT product code.
 *
 * Usage: node scripts/cdp-ui-verify.mjs <mode> <exeOrStartCmd>
 *   mode = ui | startup | memory
 */
import { spawn } from 'node:child_process';
import { appendFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';

const MODE = process.argv[2] || 'ui';
const PROJ = process.cwd();
const EVID = join(PROJ, 'evidence-r1');
const PORT = 9333;

function log(tag, obj) {
  const line = JSON.stringify({ tag, ...obj, iso: new Date().toISOString() });
  console.log(line);
  try { appendFileSync(join(EVID, `r1-${MODE}.jsonl`), line + '\n'); } catch {}
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getCdpTargets() {
  const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
  return await r.json();
}

async function cdpConnect(wsUrl) {
  return await new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    ws.onopen = () => resolve(ws);
    ws.onerror = (e) => reject(e);
  });
}

let seq = 0;
function cdpSend(ws, method, params = {}) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    const handler = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id === id) {
        ws.removeEventListener('message', handler);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(ws, expression) {
  const r = await cdpSend(ws, 'Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return r.result?.value;
}

async function waitForCdp(timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const t = await getCdpTargets();
      const page = t.find((x) => x.type === 'page');
      if (page) return page;
    } catch {}
    await sleep(300);
  }
  throw new Error('CDP target not available in time');
}

async function runUI() {
  // Launch packaged app with remote debugging (no flag file).
  const exe = resolve(process.argv[3] || 'out-node24/JYOS-Desktop-Spike-win32-x64/JYOS-Desktop-Spike.exe');
  writeFileSync(join(exe, '..', 'CDP.flag'), String(PORT));
  const child = spawn(exe, [], { cwd: join(exe, '..'), stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', (d) => process.stdout.write(`[app] ${d}`));
  child.stderr.on('data', (d) => process.stderr.write(`[app-err] ${d}`));
  try {
    const page = await waitForCdp();
    log('cdp_target', { url: page.url, title: 'n/a' });
    const ws = await cdpConnect(page.webSocketDebuggerUrl);
    await cdpSend(ws, 'Runtime.enable');
    await cdpSend(ws, 'Page.enable');

    // Read initial UI text
    const before = await evaluate(ws, `document.body.innerText`);
    log('ui_before', { text: before });

    // Find buttons and click the one whose text includes 'IPC Ping'
    const clickResult = await evaluate(ws, `(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find(x => x.textContent.includes('IPC Ping'));
      if (!b) return { clicked:false, buttons: btns.map(x=>x.textContent) };
      b.click();
      return { clicked:true, label: b.textContent };
    })()`);
    log('ui_click', clickResult);

    await sleep(800);
    const after = await evaluate(ws, `document.body.innerText`);
    log('ui_after', { text: after });

    const pass = typeof after === 'string' && after.includes('pong') && after.includes('win32');
    log('T7_ipc_ui_roundtrip', { pass, evidence: after?.split('\n').find(l => l.includes('pong')) || null });

    // Screenshot
    const shot = await cdpSend(ws, 'Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(EVID, 'r1-02-ipc-ui.png'), Buffer.from(shot.data, 'base64'));
    log('screenshot_saved', { path: join(EVID, 'r1-02-ipc-ui.png') });
    ws.close();
  } catch (e) {
    log('ui_error', { error: String(e) });
  } finally {
    if (!child.killed) child.kill();
  }
}

async function sampleMemory(label, seconds = 62) {
  // Use PowerShell from Node (allowed; not from Bash tool directly).
  const ps = `Get-Process -Name electron,JYOS-Desktop-Spike -ErrorAction SilentlyContinue | ForEach-Object { "{0},{1},{2},{3}" -f $_.Id,$_.ProcessName,$_.WorkingSet64,$_.PrivateMemorySize64 }`;
  const outPath = join(EVID, `r1-05-memory-${label}.csv`);
  writeFileSync(outPath, 'ts_ms,pid,name,working_set_bytes,private_bytes\n');
  const start = Date.now();
  let n = 0;
  while (Date.now() - start < seconds * 1000) {
    const ts = Date.now() - start;
    const res = await new Promise((resolve) => {
      const p = spawn('powershell.exe', ['-NoProfile', '-Command', ps], { stdio: ['ignore', 'pipe', 'ignore'] });
      let buf = '';
      p.stdout.on('data', (d) => buf += d.toString());
      p.on('close', () => resolve(buf));
    });
    for (const line of res.split(/\r?\n/).map(x => x.trim()).filter(Boolean)) {
      appendFileSync(outPath, `${ts},${line}\n`); n++;
    }
    await sleep(1000);
  }
  log('memory_sample_done', { label, samples: n, path: outPath, duration_s: (Date.now()-start)/1000 });
}

async function runMemory() {
  const exe = resolve(process.argv[3] || 'out-node24/JYOS-Desktop-Spike-win32-x64/JYOS-Desktop-Spike.exe');
  const child = spawn(exe, [], { cwd: join(exe, '..'), stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', (d) => process.stdout.write(`[app] ${d}`));
  log('memory_app_launched', { exe });
  await sleep(60000); // stabilize 60s
  log('memory_stabilized', { waited_s: 60 });
  await sampleMemory('stable', 62);
  if (!child.killed) child.kill();
}

async function runStartup() {
  // Cold/warm startup: launch packaged exe, measure external process->CDP page ready and internal did-finish-load.
  const exe = resolve(process.argv[3] || 'out-node24/JYOS-Desktop-Spike-win32-x64/JYOS-Desktop-Spike.exe');
  const results = [];
  for (let i = 0; i < 6; i++) {
    const kind = i < 3 ? 'cold-ish' : 'warm';
    const t0 = Date.now();
    const child = spawn(exe, [`--remote-debugging-port=${PORT + i}`], { cwd: join(exe, '..'), stdio: ['ignore', 'pipe', 'pipe'] });
    let internal = null;
    child.stdout.on('data', (d) => {
      const m = d.toString().match(/elapsed_ms=(\d+)/);
      if (m) internal = Number(m[1]);
    });
    let ext = null;
    const myPort = PORT + i;
    try {
      const start = Date.now();
      while (Date.now() - start < 20000) {
        try {
          const r = await fetch(`http://127.0.0.1:${myPort}/json/list`);
          const targets = await r.json();
          if (targets.some(x => x.type === 'page')) { ext = Date.now() - t0; break; }
        } catch {}
        await sleep(200);
      }
    } catch {}
    await sleep(500);
    child.kill();
    results.push({ kind, run: i + 1, external_to_page_ready_ms: ext, internal_did_finish_load_ms: internal });
    log('startup_run', results[results.length - 1]);
    await sleep(1500);
  }
  writeFileSync(join(EVID, 'r1-04-startup.json'), JSON.stringify(results, null, 2));
}

(async () => {
  writeFileSync(join(EVID, `.keep-${MODE}`), '');
  if (MODE === 'ui') await runUI();
  else if (MODE === 'memory') await runMemory();
  else if (MODE === 'startup') await runStartup();
  else log('unknown_mode', { MODE });
})();
