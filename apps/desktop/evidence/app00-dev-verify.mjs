/**
 * APP-00 dev-mode runtime verification — portable & safe (UI-01 maintenance).
 * - Project dir derived from import.meta.url (no hard-coded absolute paths).
 * - Uses current Node executable and project-local tool entries.
 * - Only terminates PIDs this script spawned (no taskkill /IM).
 * - Never overwrites a pre-existing CDP.flag; cleans up only its own flag.
 * - Production CDP policy unchanged (all CDP handling is dev-only in main.ts).
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, appendFileSync, existsSync, readFileSync, unlinkSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const PROJ = resolve(SCRIPT_DIR, '..');
const EVID = join(PROJ, 'evidence');
const OUT = join(EVID, 'app00-dev-verify.jsonl');
const VPORT = 5188;
let PORT = 9344; // default; overridden below by an existing CDP.flag's valid port
const NODE_EXE = process.execPath; // current Node executable, no hard-coded path
const VITE_BIN = resolve(PROJ, 'node_modules/vite/bin/vite.js');
const ELECTRON_EXE = resolve(PROJ, 'node_modules/electron/dist/electron.exe');
const FLAG = join(PROJ, 'CDP.flag');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
writeFileSync(OUT, '');

function rec(id, action, expected, actual, result, note) {
  results.push(result);
  const l = JSON.stringify({ id, action, expected, actual, result, ...(note ? { note } : {}), iso: new Date().toISOString() });
  console.log(l); appendFileSync(OUT, l + '\n');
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
    const id = ++seq; pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function ev(cdp, expression) {
  const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return r.result?.value;
}
async function waitPage(timeout = 40000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find(x => x.type === 'page' && x.url && !x.url.startsWith('about:blank'));
      if (page) return page;
    } catch {}
    await sleep(400);
  }
  return null;
}
function killOwn(pid) {
  if (!pid) return;
  try { execSync(`taskkill /F /PID ${pid} /T`, { stdio: 'ignore' }); } catch {}
}

// CDP flag: if one already exists, READ its valid port and never write/delete that file.
// Only create (and later remove) a flag when none existed.
const flagExisted = existsSync(FLAG);
const createdFlag = !flagExisted;
if (flagExisted) {
  const existing = String(readFileSync(FLAG, 'utf8')).trim();
  if (/^\d+$/.test(existing)) PORT = Number(existing);
  // existing file is left completely untouched here and in finally.
} else {
  writeFileSync(FLAG, String(PORT));
}

const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.NODE_OPTIONS;

(async () => {
  // Start Vite renderer dev server via project-local entry + current Node.
  const vite = spawn(NODE_EXE, [VITE_BIN, '--config', 'vite.renderer.config.ts', '--port', String(VPORT), '--strictPort'],
    { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'], env });
  vite.stdout.on('data', d => process.stdout.write('[vite] ' + d));
  vite.stderr.on('data', d => process.stderr.write('[vite-err] ' + d));
  let viteReady = false;
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(`http://localhost:${VPORT}/`); if (r.ok) { viteReady = true; break; } } catch {}
    await sleep(300);
  }
  if (!viteReady) rec('V0-vite-server', '启动 Vite renderer dev server', '端口可访问', {}, 'FAIL');

  const eEnv = { ...env, MAIN_WINDOW_VITE_DEV_SERVER_URL: `http://localhost:${VPORT}/`, MAIN_WINDOW_VITE_NAME: 'main_window' };
  const electron = spawn(ELECTRON_EXE, ['.'], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'], env: eEnv });
  let stdout = '';
  electron.stdout.on('data', d => { const s = d.toString(); stdout += s; process.stdout.write('[electron] ' + s); });
  electron.stderr.on('data', d => process.stderr.write('[electron-err] ' + d));

  try {
    const page = await waitPage();
    if (!page) { rec('D0-electron-launch', '启动 Electron 主进程', '页面目标存在', {}, 'FAIL'); throw new Error('no page'); }
    const ws = await new Promise((res, rej) => { const w = new WebSocket(page.webSocketDebuggerUrl); w.onopen = () => res(w); w.onerror = rej; });
    const cdp = mk(ws); await cdp('Runtime.enable'); await cdp('Page.enable');

    let mounted = false;
    for (let i = 0; i < 60; i++) { mounted = await ev(cdp, `!!document.querySelector('[data-app00-ready="mounted"]')`); if (mounted) break; await sleep(300); }
    rec('D1-renderer-mount', 'Electron 中 Renderer 挂载', '[data-app00-ready=mounted] 存在', { mounted, url: page.url }, mounted ? 'PASS' : 'FAIL');

    await sleep(700);
    const ping = await ev(cdp, `document.documentElement.getAttribute('data-ping-result')`);
    rec('D2-ping-regression', 'APP-00 Ping IPC 回归', 'data-ping-result=ok', { ping }, ping === 'ok' ? 'PASS' : 'FAIL');

    const apiKeys = await ev(cdp, `Object.keys(window.jyosDesktop||{})`);
    rec('S1-minimal-api', 'window.jyosDesktop 暴露面', '仅 ping', { apiKeys }, JSON.stringify(apiKeys) === '["ping"]' ? 'PASS' : 'FAIL');
    const leak = await ev(cdp, `({require:typeof window.require,process:typeof window.process,ipc:typeof window.ipcRenderer})`);
    rec('S2-no-node-leak', 'Renderer 无 Node/ipcRenderer 泄漏', '三者 undefined', leak, Object.values(leak).every(v => v === 'undefined') ? 'PASS' : 'FAIL');
    const unknownIpc = await ev(cdp, `({hasInvoke:typeof(window.jyosDesktop||{}).invoke,hasSend:typeof(window.jyosDesktop||{}).send})`);
    rec('S3-no-generic-invoke', '无通用 invoke(channel)', '无 invoke/send', unknownIpc, unknownIpc.hasInvoke === 'undefined' && unknownIpc.hasSend === 'undefined' ? 'PASS' : 'FAIL');

    const beforeNav = await ev(cdp, `location.href`);
    await ev(cdp, `try{location.href='https://example.com/'}catch(e){}`); await sleep(700);
    const afterNav = await ev(cdp, `location.href`);
    rec('S4-unknown-navigation-blocked', '跳转未知外部 URL', 'URL 未改变', { before: beforeNav, after: afterNav }, beforeNav === afterNav ? 'PASS' : 'FAIL');
    const newWin = await ev(cdp, `(async()=>{const w=window.open('https://example.com','_blank');await new Promise(r=>setTimeout(r,500));return w===null})()`);
    rec('S5-new-window-denied', 'window.open 新窗口', '返回 null', { returned: newWin }, newWin === true ? 'PASS' : 'FAIL');

    for (const [w, h, name] of [[1920,1080,'app00-dev-1920x1080'],[1366,768,'app00-dev-1366x768'],[1280,720,'app00-dev-1280x720']]) {
      await cdp('Emulation.setDeviceMetricsOverride', { width:w, height:h, deviceScaleFactor:1, mobile:false });
      await sleep(400);
      const r = await cdp('Page.captureScreenshot', { format:'png', captureBeyondViewport:false });
      const buf = Buffer.from(r.data, 'base64');
      writeFileSync(join(EVID, name + '.png'), buf);
      rec('SHOT-'+name, '真实 Electron 窗口截图', 'PNG 已保存', { w, h, bytes: buf.length }, 'PASS');
    }
    ws.close();
  } catch (e) {
    rec('ERROR', '脚本执行', '无异常', String(e), 'FAIL');
  } finally {
    // Only kill PIDs we spawned; never taskkill by image name.
    killOwn(electron.pid); killOwn(vite.pid);
    // Clean up only the flag we created; restore nothing if user had one.
    if (createdFlag) { try { unlinkSync(FLAG); } catch {} } // only remove our own flag; never touch a pre-existing one
    const tally = results.reduce((a, r) => (a[r] = (a[r] || 0) + 1, a), {});
    const summary = { ...tally, devStdoutHasMount: stdout.includes('RENDERER_MOUNTED'), devStdoutHasPing: stdout.includes('PING_RESULT'), flagPreExisting: flagExisted };
    appendFileSync(OUT, JSON.stringify({ id: 'SUITE_RESULT', ...summary, timestamp: new Date().toISOString() }) + '\n');
    console.log('SUITE_RESULT ' + JSON.stringify(summary));
    if ((tally.FAIL || 0) > 0) process.exitCode = 1;
  }
})();
