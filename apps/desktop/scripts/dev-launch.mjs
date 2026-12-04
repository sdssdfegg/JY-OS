import { spawn, spawnSync } from 'node:child_process';
import { access } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { constants } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJECT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const SPIKE_DIR = join(PROJECT_DIR, '..', '..', 'prototypes', 'canvas-engine-spike');
const CANVAS_ARTIFACT = join(PROJECT_DIR, 'canvas-experience', 'index.html');
const NODE_MINIMUM = [22, 12, 0];
const PNPM_REQUIRED = '12.23.0';
let forgeProcess;
let shuttingDown = false;

function log(message) {
  console.log(`[JY-OS Launcher] ${message}`);
}

function versionTuple(value) {
  const match = String(value).match(/(\d+)\.(\d+)\.(\d+)/);
  return match ? match.slice(1).map(Number) : null;
}

function atLeast(actual, minimum) {
  for (let i = 0; i < minimum.length; i++) {
    if (actual[i] > minimum[i]) return true;
    if (actual[i] < minimum[i]) return false;
  }
  return true;
}

async function checkEnvironment() {
  if (process.platform !== 'win32') {
    throw new Error('此一键启动入口面向 Windows。');
  }

  const node = versionTuple(process.versions.node);
  if (!node || !atLeast(node, NODE_MINIMUM)) {
    throw new Error(`当前 Node.js 版本为 ${process.versions.node}。请安装 Node.js 22.12.0 或更高版本后重试。`);
  }

  const pnpm = spawnSync('pnpm.cmd', ['--version'], {
    cwd: PROJECT_DIR,
    encoding: 'utf8',
    windowsHide: true,
    shell: true
  });
  if (pnpm.error || pnpm.status !== 0) {
    throw new Error('未检测到可用的 pnpm。请先安装并启用 Corepack，再重新打开终端。');
  }
  const actualPnpm = String(pnpm.stdout).trim();
  if (actualPnpm !== PNPM_REQUIRED) {
    throw new Error(`项目要求 pnpm ${PNPM_REQUIRED}，当前检测到 ${actualPnpm || '未知版本'}。请使用 Corepack 启用项目指定版本后重试。`);
  }

  const required = [
    [join(PROJECT_DIR, 'node_modules', 'vite', 'bin', 'vite.js'), 'Vite 依赖'],
    [join(PROJECT_DIR, 'node_modules', 'electron', 'dist', 'electron.exe'), 'Electron 依赖'],
    [join(PROJECT_DIR, 'node_modules', '@electron-forge', 'cli'), 'Electron Forge 依赖']
  ];

  const missing = [];
  for (const [path, label] of required) {
    try {
      await access(path, constants.R_OK);
    } catch {
      missing.push(label);
    }
  }

  if (missing.length) {
    log(`检测到依赖缺失：${missing.join('、')}，正在按锁文件安装依赖…`);
    const install = spawnSync('pnpm.cmd', ['install', '--frozen-lockfile'], {
      cwd: PROJECT_DIR,
      stdio: 'inherit',
      windowsHide: false,
      shell: true
    });
    if (install.error || install.status !== 0) {
      throw new Error('依赖安装失败。请检查网络和 pnpm 配置后重新启动。');
    }
  }
}

/**
 * UI-04-DESKTOP-EXPERIENCE-01: build the Canvas technical-experience static bundle
 * before Electron starts, so the "Canvas 技术体验" entry always loads a fresh local
 * artifact. The prototype's own dev/test/build entries are untouched; this only
 * invokes the separate `build:experience` script into apps/desktop/canvas-experience.
 */
function buildCanvasExperience() {
  log('正在构建 Canvas 技术体验产物（隔离原型独立构建）…');
  const build = spawnSync('pnpm.cmd', ['build:experience'], {
    cwd: SPIKE_DIR,
    stdio: 'inherit',
    windowsHide: false,
    shell: true
  });
  if (build.error || build.status !== 0) {
    throw new Error('Canvas 技术体验产物构建失败。请检查 prototypes/canvas-engine-spike 的构建输出。');
  }
  if (!existsSync(CANVAS_ARTIFACT)) {
    throw new Error('Canvas 技术体验产物未生成：canvas-experience/index.html 不存在。');
  }
  log('Canvas 技术体验产物已就绪。');
}

function stopOwnedLauncherProcess() {
  if (shuttingDown || !forgeProcess?.pid || forgeProcess.exitCode !== null) return;
  shuttingDown = true;
  log('正在停止本启动器启动的 Electron Forge 开发进程及其子进程…');

  const killer = spawn('taskkill', ['/PID', String(forgeProcess.pid), '/T', '/F'], {
    stdio: 'ignore',
    windowsHide: true
  });
  killer.once('error', () => {
    try { forgeProcess.kill(); } catch { /* process may already have exited */ }
  });
}

async function run() {
  await checkEnvironment();
  buildCanvasExperience();

  log('环境检查通过。交由 Electron Forge 管理 Main、Preload、Vite Renderer 与 Electron 的启动/退出生命周期。');
  log('正在启动 JY-OS 开发工作台…');

  forgeProcess = spawn(process.env.ComSpec || 'cmd.exe', [
    '/d', '/s', '/c', 'pnpm exec electron-forge start'
  ], {
    cwd: PROJECT_DIR,
    stdio: 'inherit',
    windowsHide: false,
    env: { ...process.env }
  });

  const exitCode = await new Promise((resolve, reject) => {
    forgeProcess.once('error', reject);
    forgeProcess.once('exit', code => resolve(code ?? 1));
  });
  return exitCode;
}

process.once('SIGINT', stopOwnedLauncherProcess);
process.once('SIGTERM', stopOwnedLauncherProcess);

try {
  process.exitCode = await run();
  log('JY-OS 开发进程已结束。');
} catch (error) {
  log(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
