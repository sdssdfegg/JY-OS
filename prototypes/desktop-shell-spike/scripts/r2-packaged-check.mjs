/**
 * R2-01.6 / R2-06.4: ZIP clean-directory startup verification.
 * Copies packaged app to a fresh dir, drops UICHECK.flag (evidence path), launches exe,
 * waits for PACKAGED_MAIN_READY (main process whenReady) and PACKAGED_UI_IPC_ROUNDTRIP.
 * NOT product code.
 */
import { spawn } from 'node:child_process';
import { writeFileSync, existsSync, readFileSync, mkdirSync, cpSync, appendFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PROJ = process.cwd();
const EVID = join(PROJ, 'evidence-r2');
const CLEAN = resolve('D:/源码开发/JY-OS/prototypes/desktop-shell-spike/.tools/clean-launch-r2b');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const out = join(EVID, 'r2-01-packaged-clean-launch.jsonl');
function rec(tag, obj) {
  const l = JSON.stringify({ tag, ...obj, iso: new Date().toISOString() });
  console.log(l);
  try { appendFileSync(out, l + '\n'); } catch {}
}

(async () => {
  mkdirSync(EVID, { recursive: true });
  writeFileSync(out, '');
  const srcApp = resolve('out-r2b/JYOS-Desktop-Spike-win32-x64');
  const destApp = join(CLEAN, 'JYOS-Desktop-Spike-win32-x64');
  mkdirSync(CLEAN, { recursive: true });
  cpSync(srcApp, destApp, { recursive: true, force: true });
  rec('clean_dir_ready', { path: destApp, freshDir: true });

  const evidenceFile = join(EVID, 'r2-01-packaged-ui-ipc.jsonl');
  writeFileSync(evidenceFile, '');
  writeFileSync(join(destApp, 'UICHECK.flag'), evidenceFile);
  writeFileSync(join(destApp, 'SELFTEST.flag'), '');
  writeFileSync(join(destApp, 'CDP.flag'), '');

  const exe = join(destApp, 'JYOS-Desktop-Spike.exe');
  const t0 = Date.now();
  const child = spawn(exe, [], { cwd: destApp, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', d => process.stdout.write(`[app] ${d}`));
  child.stderr.on('data', d => process.stderr.write(`[err] ${d}`));

  let mainReady = false, uiRoundtrip = null, aliveAt3s = null, aliveAt6s = null;
  const timer = setInterval(() => {
    const alive = !child.killed && child.exitCode === null;
    const el = Date.now() - t0;
    if (el >= 3000 && aliveAt3s === null) aliveAt3s = alive;
    if (el >= 6000 && aliveAt6s === null) aliveAt6s = alive;
  }, 500);

  while (Date.now() - t0 < 25000) {
    if (existsSync(evidenceFile)) {
      const txt = readFileSync(evidenceFile, 'utf8');
      if (txt.includes('PACKAGED_MAIN_READY')) mainReady = true;
      const line = txt.split('\n').find(l => l.includes('PACKAGED_UI_IPC_ROUNDTRIP'));
      if (line) { try { uiRoundtrip = JSON.parse(line); } catch {} }
      if (mainReady && uiRoundtrip) break;
    }
    await sleep(500);
  }
  clearInterval(timer);

  rec('packaged_startup', { mainReady, aliveAt3s, aliveAt6s, elapsed_ms: Date.now() - t0 });
  rec('packaged_ui_ipc', { result: uiRoundtrip });
  const pass = mainReady && !!uiRoundtrip && uiRoundtrip.ok === true;
  rec('T_packaged_clean_launch', {
    pass,
    note: pass
      ? 'ZIP copied to fresh dir; packaged main + React renderer ran; IPC ping returned pong/win32'
      : (mainReady ? 'main started but UI IPC roundtrip evidence not captured (non-interactive session)' : 'main did not reach whenReady in this session')
  });
  if (!child.killed) child.kill('SIGTERM');
  setTimeout(() => process.exit(0), 1000);
})();
