/**
 * WP-01 selftest runner — launches the packaged Electron app with --selftest,
 * waits for the evidence file, then terminates the process. NOT product code.
 */
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';

const exe = resolve(process.argv[2] || 'out-final4/JYOS-Desktop-Spike-win32-x64/JYOS-Desktop-Spike.exe');
const cwd = dirname(exe);
const evidence = resolve(process.argv[3] || join(cwd, 'selftest-evidence.jsonl'));
const perf = resolve(cwd, 'perf-raw.jsonl');

console.log(`EXE: ${exe}`);
console.log(`CWD: ${cwd}`);

// Trigger selftest via flag file (Electron filters custom argv/env).
// Flag content is the absolute evidence path the app should write to.
writeFileSync(join(cwd, 'SELFTEST.flag'), evidence);
console.log(`EVIDENCE_PATH: ${evidence}`);

const child = spawn(exe, [], {
  cwd,
  env: { ...process.env },
  stdio: ['ignore', 'pipe', 'pipe']
});

let out = '';
child.stdout.on('data', (d) => { out += d.toString(); process.stdout.write(d); });
child.stderr.on('data', (d) => { out += d.toString(); process.stderr.write(d); });

function finish(reason) {
  console.log(`FINISH_REASON: ${reason}`);
  if (!child.killed) child.kill();
  setTimeout(() => {
    console.log('=== EVIDENCE FILE ===');
    console.log(existsSync(evidence) ? readFileSync(evidence, 'utf8') : '(none)');
    console.log('=== PERF FILE ===');
    console.log(existsSync(perf) ? readFileSync(perf, 'utf8') : '(none)');
    process.exit(0);
  }, 500);
}

// selftest emits SELFTEST_DONE; wait for evidence file to contain it.
const poll = setInterval(() => {
  if (existsSync(evidence)) {
    try {
      const txt = readFileSync(evidence, 'utf8');
      if (txt.includes('SELFTEST_DONE')) {
        clearInterval(poll);
        finish('selftest_done');
      }
    } catch { /* wait */ }
  }
}, 500);

setTimeout(() => { clearInterval(poll); finish('timeout_25s'); }, 25000);

child.on('exit', (code) => {
  clearInterval(poll);
  console.log(`CHILD_EXIT: code=${code}`);
  finish('child_exit');
});
