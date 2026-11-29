import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const PROJECT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const VITE_ENTRY = join(PROJECT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
const ELECTRON_ENTRY = join(PROJECT_DIR, 'node_modules', 'electron', 'dist', 'electron.exe');
const PORT = 5188;
const DEV_SERVER_URL = `http://127.0.0.1:${PORT}/`;
const STARTUP_TIMEOUT_MS = 30_000;

let viteProcess;
let electronProcess;
let shuttingDown = false;

function log(message) {
  console.log(`[JY-OS Launcher] ${message}`);
}

async function requireFile(path, label) {
  try {
    await access(path, constants.R_OK);
  } catch {
    throw new Error(`${label}不存在：${path}\n请在项目根目录运行“启动 JY-OS.bat”，让启动器检查并安装依赖。`);
  }
}

function waitForExit(child) {
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => resolve({ code, signal }));
  });
}

/** Terminate only the process tree rooted at the child spawned by this launcher. */
async function stopOwnedProcess(child, label) {
  if (!child || child.exitCode !== null || child.signalCode !== null || !child.pid) return;

  log(`正在关闭本启动器启动的${label}进程（PID ${child.pid}）…`);
  if (process.platform === 'win32') {
    await new Promise(resolve => {
      const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true
      });
      killer.once('error', () => resolve());
      killer.once('exit', () => resolve());
    });
  } else {
    child.kill('SIGTERM');
  }
}

async function stopVite() {
  await stopOwnedProcess(viteProcess, 'Vite');
}

async function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  await stopOwnedProcess(electronProcess, 'Electron');
  await stopVite();
  process.exitCode = exitCode;
}

async function waitForViteReady(child) {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(`Vite 提前退出（exitCode=${child.exitCode}, signal=${child.signalCode}）。端口 ${PORT} 可能已被占用；请关闭占用该端口的程序后重试。`);
    }

    try {
      const response = await fetch(DEV_SERVER_URL);
      if (response.ok) return;
    } catch {
      // Vite is still starting; retry until the fixed deadline.
    }
    await delay(300);
  }

  throw new Error(`等待 Vite 超时（${STARTUP_TIMEOUT_MS / 1000} 秒）。端口 ${PORT} 可能被占用，或依赖安装不完整。`);
}

async function run() {
  if (process.platform !== 'win32') {
    throw new Error('此一键启动入口面向 Windows。其他平台请在 apps/desktop 目录使用对应开发命令。');
  }

  await requireFile(VITE_ENTRY, 'Vite 启动文件');
  await requireFile(ELECTRON_ENTRY, 'Electron 程序');

  log('正在启动本地界面服务…');
  viteProcess = spawn(process.execPath, [
    VITE_ENTRY,
    '--config', 'vite.renderer.config.ts',
    '--host', '127.0.0.1',
    '--port', String(PORT),
    '--strictPort'
  ], {
    cwd: PROJECT_DIR,
    stdio: 'inherit',
    windowsHide: false,
    env: { ...process.env }
  });

  viteProcess.once('error', error => {
    log(`Vite 启动失败：${error.message}`);
  });

  await waitForViteReady(viteProcess);
  log(`界面服务已就绪：${DEV_SERVER_URL}`);

  const electronEnv = {
    ...process.env,
    MAIN_WINDOW_VITE_DEV_SERVER_URL: DEV_SERVER_URL,
    MAIN_WINDOW_VITE_NAME: 'main_window'
  };

  log('正在启动 JY-OS 工作台…');
  electronProcess = spawn(ELECTRON_ENTRY, ['.'], {
    cwd: PROJECT_DIR,
    stdio: 'inherit',
    windowsHide: false,
    env: electronEnv
  });

  const electronExit = waitForExit(electronProcess);
  const viteExit = waitForExit(viteProcess).then(result => {
    if (!shuttingDown) {
      throw new Error(`Vite 服务意外退出（exitCode=${result.code}, signal=${result.signal}）。`);
    }
    return result;
  });

  const outcome = await Promise.race([electronExit, viteExit]);
  if (outcome && 'code' in outcome) {
    log(`JY-OS 已退出（exitCode=${outcome.code ?? 'null'}, signal=${outcome.signal ?? 'none'}）。`);
    return outcome.code ?? 0;
  }
  return 0;
}

process.once('SIGINT', () => { void shutdown(130); });
process.once('SIGTERM', () => { void shutdown(143); });

try {
  const exitCode = await run();
  await stopVite();
  process.exitCode = exitCode;
} catch (error) {
  log(error instanceof Error ? error.message : String(error));
  await shutdown(1);
}
