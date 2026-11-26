import { app, BrowserWindow, dialog, ipcMain, utilityProcess, shell, session, safeStorage } from 'electron';
import { z } from 'zod';
import * as path from 'node:path';
import { IPC_CHANNELS, UI_READY_CHANNEL, SAFE_STORAGE_TEST_CHANNEL, probeSafeStorage, type TaskProgress } from '../contracts';

// R3A: test-only IPC hooks are compiled OUT of production builds.
declare const __WP01_TEST_HOOKS__: boolean;

/**
 * WP-01 main process — security baseline + background isolation validation.
 * NOT product code.
 * Forge 8 Vite plugin emits CJS (.cjs) into .vite/build; preload.cjs is a sibling of main.cjs.
 */

// R2-01 CDP automation hook (dev only): enable remote debugging before app ready.
// R3-02/R3-04: CDP debugging is DEV-ONLY. Never enabled in packaged production build,
// regardless of any flag file present (prevents remote-debugging-port in shipped app).
try {
  const _fs0 = require('node:fs');
  const cdpFlag = path.join(process.cwd(), 'CDP.flag');
  // R3A: production packaged NEVER enables CDP. A dedicated test build
  // (JYOS_TEST_BUILD=1) may enable it in packaged mode for runtime verification only.
  const testBuild = typeof __WP01_TEST_HOOKS__ !== 'undefined' && __WP01_TEST_HOOKS__;
  if ((!app.isPackaged || testBuild) && _fs0.existsSync(cdpFlag)) {
    const port = _fs0.readFileSync(cdpFlag, 'utf8').trim() || '9333';
    app.commandLine.appendSwitch('remote-debugging-port', port);
    console.log(`[WP01] cdp-enabled port=${port}`);
  } else if (app.isPackaged && _fs0.existsSync(cdpFlag)) {
    console.warn('[WP01] CDP.flag present but ignored: remote debugging disabled in packaged build');
  }
} catch { /* ignore */ }

const START_TS = Date.now();
console.log(`[WP01] startup-process-start ms=${START_TS} iso=${new Date().toISOString()}`);

let mainWindow: BrowserWindow | null = null;
let taskProcess: Electron.UtilityProcess | null = null;
let taskSeq = 0;
let mainWebContentsId: number | null = null;

// selftest flag (headless validation path) — unchanged from R1.
const SELFTEST_FLAG = path.join(process.cwd(), 'SELFTEST.flag');
const UICHECK_FLAG = path.join(process.cwd(), 'UICHECK.flag');
let evidencePath = path.join(process.cwd(), 'selftest-evidence.jsonl');
let uiCheck = false;
function readSelftestConfig(): boolean {
  try {
    const fs = require('node:fs');
    if (!fs.existsSync(SELFTEST_FLAG)) return false;
    const content = fs.readFileSync(SELFTEST_FLAG, 'utf8').trim();
    if (!content) return false;
    evidencePath = content;
    return true;
  } catch { return false; }
}
function writeEvidence(line: object) {
  try {
    const fs = require('node:fs');
    fs.appendFileSync(evidencePath, JSON.stringify(line) + '\n');
  } catch (e) { console.log(`[WP01] evidence write failed: ${String(e)}`); }
}

const RUN_MOCK_TASK_SCHEMA = z.object({ durationMs: z.number().int().min(100).max(30_000) });

/** R2-02 QA-F05: allowlisted origins — packaged only app's own file://; dev only injected devUrl. */
function allowedOrigins(): Set<string> {
  const set = new Set<string>();
  if (app.isPackaged) {
    set.add('file://'); // packaged renderer loaded from app.asar file://
  } else {
    const devUrl = process.env['MAIN_WINDOW_VITE_DEV_SERVER_URL'];
    if (devUrl) { try { set.add(new URL(devUrl).origin); } catch { /* ignore */ } }
  }
  return set;
}
/**
 * QA-F05: only THIS app's own index.html is an acceptable file:// sender.
 * Strict absolute-path equality against the app's packaged/dev renderer path.
 */
function isOwnFileUrl(url: string): boolean {
  if (!url.startsWith('file://')) return false;
  try {
    // file:// URL pathname starts with '/C:/...' on Windows; path.join(__dirname) does not.
    // Normalize drive-letter paths by stripping a single leading slash before comparing.
    const norm = (p: string) => {
      let s = decodeURIComponent(p).replace(/\\/g, '/').toLowerCase();
      if (/^\/[a-z]:/.test(s)) s = s.slice(1); // strip leading slash before Windows drive letter
      return s;
    };
    const incoming = norm(new URL(url).pathname);
    const own = norm(path.join(__dirname, `../renderer/${process.env['MAIN_WINDOW_VITE_NAME'] ?? 'main_window'}/index.html`));
    return incoming === own;
  } catch { return false; }
}

/**
 * R2-02:统一 IPC 来源校验。
 * 拒绝 senderFrame===null、非主 frame、非预期 webContents、非允许 origin。
 */
function isTrustedSender(event: Electron.IpcMainInvokeEvent | Electron.IpcMainEvent): boolean {
  try {
    const wc = event.sender;
    if (!wc || wc.isDestroyed()) return false;
    // QA-F05: webContents check is mandatory in normal window mode.
    if (mainWebContentsId === null || wc.id !== mainWebContentsId) return false;
    const frame = event.senderFrame;
    if (!frame) return false; // reject null senderFrame
    if (frame !== wc.mainFrame) return false; // main frame only; reject iframe/subframe
    const url = frame.url || '';
    let origin = '';
    try { origin = new URL(url).origin; } catch { origin = ''; }
    const ok = allowedOrigins().has(origin) || isOwnFileUrl(url);
    if (!ok) console.warn(`[WP01] IPC sender rejected origin=${origin} url=${url}`);
    return ok;
  } catch (e) {
    console.warn(`[WP01] IPC sender check error ${String(e)}`);
    return false;
  }
}

/** R2-02: CSP — dev allows local Vite HMR only; production is strict. */
function installCsp() {
  const isDev = !app.isPackaged;
  // QA-F06: dev exceptions limited to the injected dev server origin (not all local ports).
  const devOrigin = (() => { try { return new URL(process.env['MAIN_WINDOW_VITE_DEV_SERVER_URL'] || '').origin; } catch { return 'http://127.0.0.1:5188'; } })();
  const devWs = devOrigin.replace(/^http/, 'ws');
  const devCsp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-eval' 'unsafe-inline' ${devOrigin}`,
    "style-src 'self' 'unsafe-inline'",
    `connect-src 'self' ${devOrigin} ${devWs}`,
    "img-src 'self' data:",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'"
  ].join('; ');
  const prodCsp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "connect-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'"
  ].join('; ');
  const policy = isDev ? devCsp : prodCsp;

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [policy]
      }
    });
  });
  writeEvidence({ test: 'CSP_INSTALLED', ok: true, detail: { mode: isDev ? 'dev' : 'production', policy } });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 640,
    webPreferences: {
      // R2-01 ROOT CAUSE FIX: preload.cjs is emitted as sibling of main.cjs in .vite/build
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true
    }
  });
  mainWebContentsId = mainWindow.webContents.id;

  // R2-01 diagnostics: load failures / renderer crashes.
  mainWindow.webContents.on('did-fail-load', (_e, errorCode, errorDescription, validatedURL) => {
    const msg = { test: 'DID_FAIL_LOAD', ok: false, detail: { errorCode, errorDescription, validatedURL } };
    console.log(`[WP01] ${JSON.stringify(msg)}`); writeEvidence(msg);
  });
  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    const msg = { test: 'RENDER_PROCESS_GONE', ok: false, detail: details };
    console.log(`[WP01] ${JSON.stringify(msg)}`); writeEvidence(msg);
  });
  mainWindow.webContents.on('preload-error', (_e, preloadPath, error) => {
    const msg = { test: 'PRELOAD_ERROR', ok: false, detail: { preloadPath, error: String(error) } };
    console.log(`[WP01] ${JSON.stringify(msg)}`); writeEvidence(msg);
  });

  mainWindow.webContents.once('did-finish-load', () => {
    const elapsed = Date.now() - START_TS;
    console.log(`[WP01] startup-did-finish-load elapsed_ms=${elapsed}`);
    writeEvidence({ test: 'DID_FINISH_LOAD', ok: true, detail: { elapsed_ms: elapsed } });
  });

  const devUrl = process.env['MAIN_WINDOW_VITE_DEV_SERVER_URL'];
  const selftest = process.env['JYOS_SELFTEST'] === '1' || process.argv.includes('--selftest');
  const rendererHtml = app.isPackaged
    ? path.join(__dirname, `../renderer/${process.env['MAIN_WINDOW_VITE_NAME'] ?? 'main_window'}/index.html`)
    : path.join(app.getAppPath(), 'index.html');
  const query: Record<string, string> = {};
  if (selftest) query.selftest = '1';
  if (uiCheck) query.uicheck = '1';
  const hasQuery = Object.keys(query).length > 0;
  if (devUrl) {
    mainWindow.loadURL(hasQuery ? `${devUrl}?${new URLSearchParams(query).toString()}` : devUrl);
  } else if (hasQuery) {
    mainWindow.loadFile(rendererHtml, { query });
  } else {
    mainWindow.loadFile(rendererHtml);
  }

  // QA-F05: block main-frame AND sub-frame navigation outside the allowlist.
  // No https bypass: external links must use setWindowOpenHandler -> shell.openExternal.
  const navAllowed = (url: string) => {
    let origin = '';
    try { origin = new URL(url).origin; } catch { /* ignore */ }
    return allowedOrigins().has(origin) || isOwnFileUrl(url);
  };
  mainWindow.webContents.on('will-navigate', (navEvent, url) => {
    if (!navAllowed(url)) { navEvent.preventDefault(); console.warn(`[WP01] navigation blocked url=${url}`); }
  });
  // will-frame-navigate exists at runtime in Electron 45 but is missing from shipped typings.
  (mainWindow.webContents as unknown as {
    on: (ev: string, cb: (e: { preventDefault(): void }, url: string) => void) => void
  }).on('will-frame-navigate', (navEvent, url) => {
    if (!navAllowed(url)) { navEvent.preventDefault(); console.warn(`[WP01] frame navigation blocked url=${url}`); }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('console-message', (_e, _level, message) => {
    if (message.startsWith('[WP01]')) {
      console.log(message);
      try { writeEvidence(JSON.parse(message.replace('[WP01]', ''))); } catch { /* non-JSON log line */ }
    }
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

function broadcast(progress: TaskProgress) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('spike:task-progress', progress);
  }
}
function stopTaskProcess(reason: string) {
  if (!taskProcess) return;
  taskProcess.kill();
  taskProcess = null;
  broadcast({ id: `mock-${taskSeq}`, state: 'interrupted', progress: 0, message: reason });
}

function registerIpc() {
  ipcMain.handle(IPC_CHANNELS.PING, async (event) => {
    if (!isTrustedSender(event)) return { ok: false as const, echo: 'rejected', platform: '' };
    return { ok: true as const, echo: 'pong', platform: process.platform };
  });

  ipcMain.handle(IPC_CHANNELS.OPEN_TEXT_FILE, async (event) => {
    if (!isTrustedSender(event)) return { cancelled: true, error: 'sender rejected' };
    if (!mainWindow) return { cancelled: true };
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'WP-01: 选择文本文件（只读验证）',
      properties: ['openFile'],
      filters: [{ name: 'Text', extensions: ['txt', 'md', 'json'] }]
    });
    if (canceled || filePaths.length === 0) return { cancelled: true };
    const target = filePaths[0];
    const fs = await import('node:fs/promises');
    try {
      const stat = await fs.stat(target);
      if (!stat.isFile() || stat.size > 256 * 1024) {
        return { cancelled: false, path: target, error: '文件过大或非普通文件，已拒绝读取（>256KB）' };
      }
      const content = await fs.readFile(target, 'utf8');
      return { cancelled: false, path: target, content: content.slice(0, 4096) };
    } catch (err) {
      return { cancelled: false, path: target, error: String(err) };
    }
  });

  ipcMain.handle(IPC_CHANNELS.RUN_MOCK_TASK, async (event, payload: unknown) => {
    if (!isTrustedSender(event)) return { id: `mock-${taskSeq}`, state: 'failed' as const, progress: 0, message: 'sender rejected' };
    const parsed = RUN_MOCK_TASK_SCHEMA.safeParse(payload);
    if (!parsed.success) return { id: `mock-${taskSeq}`, state: 'failed' as const, progress: 0, message: '参数校验失败' };
    stopTaskProcess('前置任务被取消');
    const id = `mock-${++taskSeq}`;
    const workerPath = path.join(__dirname, 'task-worker.cjs');
    return await new Promise<TaskProgress>((resolve) => {
      const child = utilityProcess.fork(workerPath, [], { stdio: ['ignore', 'pipe', 'pipe'], serviceName: 'jyos-spike-task' });
      taskProcess = child;
      let settled = false;
      // QA-F08: only clear taskProcess if it still points to THIS child (avoid clobbering a newer task).
      const finish = (p: TaskProgress) => {
        if (settled) return;
        settled = true;
        if (taskProcess === child) taskProcess = null;
        resolve(p);
      };
      child.on('message', (msg: unknown) => { const p = msg as TaskProgress; broadcast(p); if (['succeeded','failed','cancelled'].includes(p.state)) finish(p); });
      child.on('exit', (code: number) => { if (!settled) finish({ id, state: code === 0 ? 'succeeded' : 'interrupted', progress: 100, message: `worker exit code=${code}` }); });
      child.stderr?.on('data', (chunk: Buffer) => broadcast({ id, state: 'running', progress: 0, message: `worker stderr: ${chunk.toString().slice(0, 200)}` }));
      child.postMessage({ durationMs: parsed.data.durationMs, id });
    });
  });

  ipcMain.handle(IPC_CHANNELS.CANCEL_MOCK_TASK, async (event) => {
    if (!isTrustedSender(event)) return { accepted: false };
    if (!taskProcess) return { accepted: false };
    stopTaskProcess('用户取消');
    return { accepted: true };
  });

  // R3A: safeStorage test IPC exists ONLY in dedicated test builds (JYOS_TEST_BUILD=1).
  // Production packages register no test-only IPC handler.
  if (typeof __WP01_TEST_HOOKS__ !== 'undefined' && __WP01_TEST_HOOKS__) {
    // R2-06.1 async safeStorage capability test with a FAKE value only.
    // Never uses real credentials; never logs plaintext or ciphertext.
    ipcMain.handle(SAFE_STORAGE_TEST_CHANNEL, async (event) => {
      if (!isTrustedSender(event)) return { available: false, error: 'sender rejected' };
      return probeSafeStorage(safeStorage); // fake value only; no plaintext/ciphertext logged
    });
  }

  // R2-01 readiness handshake: renderer confirms React mounted + window.spike present.
  ipcMain.handle(UI_READY_CHANNEL, async (event) => {
    if (!isTrustedSender(event)) return { accepted: false };
    const elapsed = Date.now() - START_TS;
    const payload = { test: 'APP_UI_READY', ok: true, detail: { elapsed_ms: elapsed } };
    console.log(`[WP01] ${JSON.stringify(payload)}`);
    writeEvidence(payload);
    return { accepted: true, elapsed_ms: elapsed };
  });
}

// Headless selftest (R1, retained).
async function runMainProcessSelfTest() {
  const rec = (t: string, ok: boolean, d: unknown) => { console.log(`[WP01] ${JSON.stringify({ test: t, ok, detail: d })}`); writeEvidence({ test: t, ok, detail: d, iso: new Date().toISOString() }); };
  const workerPath = path.join(__dirname, 'task-worker.cjs');
  await new Promise<void>((resolve) => {
    const child = utilityProcess.fork(workerPath, [], { stdio: ['ignore', 'pipe', 'pipe'], serviceName: 'jyos-selftest-complete' });
    const states: string[] = [];
    child.on('message', (msg: unknown) => { const p = msg as TaskProgress; states.push(p.state); if (p.state === 'succeeded' || p.state === 'failed') { rec('T9_isolated_task_completes', p.state === 'succeeded' && states.includes('running'), { final: p.state, progress: p.progress, states, pid: child.pid }); child.kill(); resolve(); } });
    child.postMessage({ durationMs: 1000, id: 'selftest-complete' });
    setTimeout(() => { rec('T9_isolated_task_completes', false, { timeout: true }); child.kill(); resolve(); }, 8000);
  });
  // QA-F08: verify the OS process actually exited, not just kill() return value.
  await new Promise<void>((resolve) => {
    const child = utilityProcess.fork(workerPath, [], { stdio: ['ignore', 'pipe', 'pipe'], serviceName: 'jyos-selftest-cancel' });
    let exited = false;
    child.on('exit', (code: number) => { exited = true; rec('T10_worker_exit_observed', true, { pid: child.pid, exitCode: code }); });
    setTimeout(() => {
      const killed = child.kill();
      // Give OS a moment to deliver exit event before asserting.
      setTimeout(() => {
        rec('T10_cancel_releases', killed === true && exited, { killAccepted: killed, pid: child.pid, exitObserved: exited });
        resolve();
      }, 400);
    }, 500);
    child.postMessage({ durationMs: 10000, id: 'selftest-cancel' });
  });
  rec('SELFTEST_DONE', true, 'all automated main-process cases emitted');
  setTimeout(() => app.quit(), 500);
}

app.whenReady().then(() => {
  installCsp();
  registerIpc();
  // R2-06 packaged UI check: flag content = absolute evidence path.
  try {
    const fs = require('node:fs');
    if (fs.existsSync(UICHECK_FLAG)) {
      const content = fs.readFileSync(UICHECK_FLAG, 'utf8').trim();
      if (content) {
        evidencePath = content; uiCheck = true;
        writeEvidence({ test: 'PACKAGED_MAIN_READY', ok: true, detail: { packaged: app.isPackaged, cwd: process.cwd() } });
      }
    }
  } catch { /* ignore */ }
  if (readSelftestConfig()) {
    writeEvidence({ test: 'APP_READY', ok: true, detail: 'app.whenReady fired', iso: new Date().toISOString() });
    void runMainProcessSelfTest();
  } else {
    createWindow();
  }
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { stopTaskProcess('应用退出'); if (process.platform !== 'win32') app.quit(); });
app.on('before-quit', () => { stopTaskProcess('应用退出'); });
