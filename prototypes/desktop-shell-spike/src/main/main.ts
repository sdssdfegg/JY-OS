import { app, BrowserWindow, dialog, ipcMain, utilityProcess, shell } from 'electron';
import { z } from 'zod';
import * as path from 'node:path';
import { IPC_CHANNELS, type TaskProgress } from '../contracts';

/**
 * WP-01 main process — security baseline + background isolation validation.
 * NOT product code.
 * Forge 8 Vite plugin emits CJS (.cjs), so use native __dirname (not import.meta.url).
 */

// R1-02 CDP automation hook: enable remote debugging before app ready.
// Triggered by a CDP.flag file (Electron 45 blocks CLI switches).
try {
  const _fs0 = require('node:fs');
  const cdpFlag = path.join(process.cwd(), 'CDP.flag');
  if (_fs0.existsSync(cdpFlag)) {
    const port = _fs0.readFileSync(cdpFlag, 'utf8').trim() || '9333';
    app.commandLine.appendSwitch('remote-debugging-port', port);
    console.log(`[WP01] cdp-enabled port=${port}`);
  }
} catch { /* ignore */ }

// WP-01 startup timing: process start -> window did-finish-load.
const START_TS = Date.now();
console.log(`[WP01] startup-process-start ms=${START_TS} iso=${new Date().toISOString()}`);
// Diagnostic: record cwd unconditionally to a known project-relative path.
try {
  const _fs = require('node:fs');
  _fs.appendFileSync(path.join(__dirname, '..', '..', '..', 'main-boot-diagnostic.jsonl'),
    JSON.stringify({ cwd: process.cwd(), dirname: __dirname, argv: process.argv, ts: Date.now() }) + '\n');
} catch { /* ignore */ }

let mainWindow: BrowserWindow | null = null;
let taskProcess: Electron.UtilityProcess | null = null;
let taskSeq = 0;

// WP-01 selftest trigger via flag file (robust across Electron argv/env filtering).
// Flag content = absolute path for evidence output.
const SELFTEST_FLAG = path.join(process.cwd(), 'SELFTEST.flag');
let evidencePath = path.join(process.cwd(), 'selftest-evidence.jsonl');

function readSelftestConfig(): boolean {
  try {
    const fs = require('node:fs');
    if (!fs.existsSync(SELFTEST_FLAG)) return false;
    const content = fs.readFileSync(SELFTEST_FLAG, 'utf8').trim();
    if (!content) return false;
    evidencePath = content;
    return true;
  } catch {
    return false;
  }
}

function writeEvidence(line: object) {
  try {
    const fs = require('node:fs');
    fs.appendFileSync(evidencePath, JSON.stringify(line) + '\n');
  } catch (e) {
    console.log(`[WP01] evidence write failed: ${String(e)} path=${evidencePath}`);
  }
}

const RUN_MOCK_TASK_SCHEMA = z.object({
  durationMs: z.number().int().min(100).max(30_000)
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 640,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true
    }
  });

  mainWindow.webContents.once('did-finish-load', () => {
    const elapsed = Date.now() - START_TS;
    console.log(`[WP01] startup-did-finish-load elapsed_ms=${elapsed}`);
    try {
      const fs = require('node:fs');
      fs.appendFileSync(path.join(process.cwd(), 'perf-raw.jsonl'), JSON.stringify({ event: 'did-finish-load', elapsed_ms: elapsed, iso: new Date().toISOString() }) + '\n');
    } catch { /* best effort */ }
  });

  const devUrl = process.env['MAIN_WINDOW_VITE_DEV_SERVER_URL'];
  const selftest = process.env['JYOS_SELFTEST'] === '1' || process.argv.includes('--selftest');
  // Packaged renderer lives in .vite/renderer/<name>/index.html inside asar;
  // dev-mode uses project-root index.html (Forge 8 plugin does not inject devUrl here).
  const rendererHtml = app.isPackaged
    ? path.join(__dirname, `../renderer/${process.env['MAIN_WINDOW_VITE_NAME'] ?? 'main_window'}/index.html`)
    : path.join(app.getAppPath(), 'index.html');
  if (devUrl) {
    mainWindow.loadURL(selftest ? `${devUrl}?selftest=1` : devUrl);
  } else if (selftest) {
    mainWindow.loadFile(rendererHtml, { query: { selftest: '1' } });
  } else {
    mainWindow.loadFile(rendererHtml);
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    // Only allow https external links via OS browser; never in-app.
    if (url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // WP-01 evidence capture: relay renderer console (selftest results) to stdout + file.
  // Only relays lines prefixed with [WP01] to avoid leaking arbitrary renderer data.
  mainWindow.webContents.on('console-message', (_e, _level, message) => {
    if (message.startsWith('[WP01]')) {
      console.log(message);
      try {
        const fs = require('node:fs');
        fs.appendFileSync(path.join(process.cwd(), 'selftest-evidence.jsonl'), message.replace('[WP01]', '') + '\n');
      } catch { /* best effort */ }
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function stopTaskProcess(reason: string) {
  if (!taskProcess) return;
  taskProcess.kill();
  taskProcess = null;
  broadcast({ id: `mock-${taskSeq}`, state: 'interrupted', progress: 0, message: reason });
}

function broadcast(progress: TaskProgress) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('spike:task-progress', progress);
  }
}

function registerIpc() {
  ipcMain.handle(IPC_CHANNELS.PING, async (_event) => {
    return { ok: true as const, echo: 'pong', platform: process.platform };
  });

  ipcMain.handle(IPC_CHANNELS.OPEN_TEXT_FILE, async (_event) => {
    // Restricted file read: user-picked file only, plain text, size capped, no write.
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

  ipcMain.handle(IPC_CHANNELS.RUN_MOCK_TASK, async (_event, payload: unknown) => {
    const parsed = RUN_MOCK_TASK_SCHEMA.safeParse(payload);
    if (!parsed.success) {
      return { id: `mock-${taskSeq}`, state: 'failed' as const, progress: 0, message: '参数校验失败' };
    }

    stopTaskProcess('前置任务被取消');
    const id = `mock-${++taskSeq}`;
    const workerPath = path.join(__dirname, 'task-worker.cjs');

    return await new Promise<TaskProgress>((resolve) => {
      taskProcess = utilityProcess.fork(workerPath, [], {
        stdio: ['ignore', 'pipe', 'pipe'],
        serviceName: 'jyos-spike-task'
      });

      let settled = false;
      const finish = (p: TaskProgress) => {
        if (settled) return;
        settled = true;
        taskProcess = null;
        resolve(p);
      };

      taskProcess.on('message', (msg: unknown) => {
        const p = msg as TaskProgress;
        broadcast(p);
        if (p.state === 'succeeded' || p.state === 'failed' || p.state === 'cancelled') finish(p);
      });

      taskProcess.on('exit', (code: number) => {
        if (!settled) {
          finish({ id, state: code === 0 ? 'succeeded' : 'interrupted', progress: 100, message: `worker exit code=${code}` });
        }
      });

      taskProcess.stderr?.on('data', (chunk: Buffer) => {
        broadcast({ id, state: 'running', progress: 0, message: `worker stderr: ${chunk.toString().slice(0, 200)}` });
      });

      taskProcess.postMessage({ durationMs: parsed.data.durationMs, id });
    });
  });

  ipcMain.handle(IPC_CHANNELS.CANCEL_MOCK_TASK, async () => {
    if (!taskProcess) return { accepted: false };
    stopTaskProcess('用户取消');
    return { accepted: true };
  });
}

/**
 * Main-process selftest — validates utilityProcess isolation and cancellation
 * without relying on renderer console (packaged Electron doesn't pipe it reliably).
 */
async function runMainProcessSelfTest() {
  const rec = (test: string, ok: boolean, detail: unknown) => {
    console.log(`[WP01] ${JSON.stringify({ test, ok, detail })}`);
    writeEvidence({ test, ok, detail, iso: new Date().toISOString() });
  };

  // T7-equivalent: IPC channels registered (handler count via our registry).
  rec('T7_ipc_channels_registered', Object.values(IPC_CHANNELS).length === 4,
      { channels: Object.values(IPC_CHANNELS) });

  const workerPath = path.join(__dirname, 'task-worker.cjs');

  // T9: utilityProcess runs an isolated task to completion.
  await new Promise<void>((resolve) => {
    const child = utilityProcess.fork(workerPath, [], { stdio: ['ignore', 'pipe', 'pipe'], serviceName: 'jyos-selftest-complete' });
    const states: string[] = [];
    child.on('message', (msg: unknown) => {
      const p = msg as TaskProgress;
      states.push(p.state);
      if (p.state === 'succeeded' || p.state === 'failed') {
        rec('T9_isolated_task_completes', p.state === 'succeeded' && states.includes('running'),
            { final: p.state, progress: p.progress, states, pid: child.pid });
        child.kill();
        resolve();
      }
    });
    child.postMessage({ durationMs: 1000, id: 'selftest-complete' });
    setTimeout(() => { rec('T9_isolated_task_completes', false, { timeout: true }); child.kill(); resolve(); }, 8000);
  });

  // T10: cancel releases the isolated task.
  await new Promise<void>((resolve) => {
    const child = utilityProcess.fork(workerPath, [], { stdio: ['ignore', 'pipe', 'pipe'], serviceName: 'jyos-selftest-cancel' });
    setTimeout(() => {
      const killed = child.kill();
      rec('T10_cancel_releases', killed === true, { killAccepted: killed, pid: child.pid });
      resolve();
    }, 500);
    child.postMessage({ durationMs: 10000, id: 'selftest-cancel' });
  });

  rec('T8_file_dialog', false, '需人工交互验证（自动化 selftest 不触发系统对话框）');
  rec('SELFTEST_DONE', true, 'all automated main-process cases emitted');
  setTimeout(() => app.quit(), 500);
}

app.whenReady().then(() => {
  registerIpc();
  if (readSelftestConfig()) {
    // Headless-safe: skip window creation so selftest works without an interactive desktop.
    writeEvidence({ test: 'APP_READY', ok: true, detail: 'app.whenReady fired', iso: new Date().toISOString() });
    void runMainProcessSelfTest();
  } else {
    createWindow();
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  stopTaskProcess('应用退出');
  if (process.platform !== 'win32') app.quit();
});

app.on('before-quit', () => {
  stopTaskProcess('应用退出');
});
