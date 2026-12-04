import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { arch, platform, release } from 'node:os';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const output = resolve(root, 'artifacts');
const feedbackPath = resolve(root, 'UI-04-TECH-R1-本机测试反馈.txt');
const logPath = resolve(output, 'ui04-tech-run.log');
const jsonPath = resolve(output, 'ui04-tech-run.json');
const startedAt = new Date().toISOString();
const environment = { platform: platform(), release: release(), arch: arch(), node: process.version };
const commands = [
  ['typecheck', ['exec', 'tsc', '--noEmit']],
  ['lint', ['exec', 'oxlint', 'src', 'tests', 'e2e', 'scripts']],
  ['unit', ['exec', 'vitest', 'run']],
  ['build', ['exec', 'vite', 'build']],
  // CI invokes the BAT entry after a separate full Playwright step; skip the duplicate
  // there. Node/pnpm/install/typecheck/lint/unit/build and failure feedback still run.
  ...(process.env.UI04_SKIP_E2E === '1' ? [] : [['e2e', ['exec', 'playwright', 'test']]]),
];
const results = [];
const log = [];

async function execute(name, args) {
  const command = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
  log.push('\n===== ' + name + ' =====\n$ pnpm ' + args.join(' ') + '\n');
  return new Promise((resolveResult) => {
    let stdout = '', stderr = '', settled = false;
    const child = spawn(command, args, { cwd: root, shell: process.platform === 'win32', windowsHide: true });
    child.stdout?.on('data', (chunk) => { stdout += chunk.toString(); });
    child.stderr?.on('data', (chunk) => { stderr += chunk.toString(); });
    const finish = (code, error) => {
      if (settled) return;
      settled = true;
      const outputText = stdout + (stderr ? '\n[stderr]\n' + stderr : '') + (error ? '\n[spawn error] ' + error.message : '');
      log.push(outputText);
      resolveResult({ name, exitCode: code, status: code === 0 ? 'PASS' : 'FAIL', output: outputText });
    };
    child.once('error', (error) => finish(127, error));
    child.once('close', (code) => finish(code ?? 1));
  });
}

let runnerError = null;
try {
  await mkdir(output, { recursive: true });
  for (const [name, args] of commands) results.push(await execute(name, args));
} catch (error) {
  runnerError = error instanceof Error ? error.stack ?? error.message : String(error);
} finally {
  const finishedAt = new Date().toISOString();
  const report = {
    suite: 'UI-04-TECH-R1',
    startedAt,
    finishedAt,
    environment,
    e2eSkipped: process.env.UI04_SKIP_E2E === '1',
    results: results.map(({name,exitCode,status}) => ({name,exitCode,status})),
    runnerError,
    notes: ['本机命令执行结果；不得与 GitHub Hosted Runner 记录混用。', '浏览器帧间隔与交互下一帧响应不等于真实物理输入到显示器发光延迟。', 'GPU/显存及操作系统进程级 CPU/内存若无可靠采样器则为 NOT AVAILABLE。'],
  };
  const feedback = [
    '[UI-04-TECH-R1 本机验证反馈]',
    '开始时间：' + startedAt,
    '结束时间：' + finishedAt,
    '环境：' + environment.platform + ' ' + environment.release + ' ' + environment.arch,
    'Node：' + environment.node,
    ...commands.map(([name]) => {
      const result = results.find((item) => item.name === name);
      return name + '：' + (result ? result.status + ' (exit ' + result.exitCode + ')' : 'NOT RUN');
    }),
    '运行器异常：' + (runnerError ?? '无'),
    'GPU/显存、物理输入到显示器延迟：NOT AVAILABLE（未使用系统级采样器）',
    'JSON：artifacts/ui04-tech-run.json',
    '日志：artifacts/ui04-tech-run.log',
    '[反馈结束]',
  ].join('\r\n');
  try {
    await mkdir(output, { recursive: true });
    await writeFile(jsonPath, JSON.stringify(report, null, 2), 'utf8');
    await writeFile(logPath, log.join(''), 'utf8');
    await writeFile(feedbackPath, feedback, 'utf8');
  } catch (writeError) {
    process.stderr.write('无法写入完整反馈文件：' + String(writeError) + '\n');
    process.exitCode = 1;
  }
  if (runnerError || results.some((result) => result.status !== 'PASS') || results.length !== commands.length) process.exitCode = 1;
}
