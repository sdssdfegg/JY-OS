/**
 * R1-04 startup measurement: cold-ish (first after app not running) vs warm (immediate relaunch).
 * Measures: external spawn -> did-finish-load line (stdout), and internal module-load -> did-finish-load.
 * NOT product code. Uses packaged exe (no CDP needed).
 */
import { spawn } from 'node:child_process';
import { writeFileSync, appendFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const EXE = resolve(process.argv[2] || 'out-cdp3/JYOS-Desktop-Spike-win32-x64/JYOS-Desktop-Spike.exe');
const EVID = join(process.cwd(), 'evidence-r1');
const OUT = join(EVID, 'r1-04-startup.jsonl');
writeFileSync(OUT, '');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function rec(o) { const l = JSON.stringify({ ...o, iso: new Date().toISOString() }); console.log(l); appendFileSync(OUT, l + '\n'); }

async function launchOnce(kind, idx) {
  // ensure no leftover
  const t0 = Date.now();
  const child = spawn(EXE, [], { cwd: join(EXE, '..'), stdio: ['ignore', 'pipe', 'pipe'] });
  let internalMs = null, externalMs = null, startupLine = null;
  await new Promise((resolveP) => {
    let buf = '';
    const onData = (d) => {
      buf += d.toString();
      const m = buf.match(/startup-did-finish-load elapsed_ms=(\d+)/);
      if (m && internalMs === null) {
        internalMs = Number(m[1]);
        externalMs = Date.now() - t0;
        startupLine = m[0];
        resolveP();
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('exit', () => resolveP());
    setTimeout(resolveP, 15000);
  });
  child.kill();
  await sleep(500);
  const r = { kind, run: idx, external_spawn_to_did_finish_ms: externalMs, internal_module_to_did_finish_ms: internalMs, stdout_marker: startupLine };
  rec(r);
  return r;
}

(async () => {
  const results = [];
  // cold-ish: first launch after no app running (OS file cache NOT cleared - no reproducible control method)
  for (let i = 1; i <= 3; i++) results.push(await launchOnce('cold-ish', i));
  await sleep(2000);
  // warm: immediate relaunch with files cached
  for (let i = 1; i <= 3; i++) results.push(await launchOnce('warm', i));
  const summarize = (kind) => {
    const vals = results.filter(r => r.kind === kind && r.internal_module_to_did_finish_ms != null).map(r => r.internal_module_to_did_finish_ms);
    const ext = results.filter(r => r.kind === kind && r.external_spawn_to_did_finish_ms != null).map(r => r.external_spawn_to_did_finish_ms);
    if (!vals.length) return null;
    const med = a => { const s=[...a].sort((x,y)=>x-y); return s[Math.floor(s.length/2)]; };
    return { kind, n: vals.length, internal: { values: vals, mean: Math.round(vals.reduce((a,b)=>a+b,0)/vals.length), median: med(vals), min: Math.min(...vals), max: Math.max(...vals) }, external: { values: ext, mean: Math.round(ext.reduce((a,b)=>a+b,0)/ext.length), median: med(ext), min: Math.min(...ext), max: Math.max(...ext) } };
  };
  rec({ summary: [summarize('cold-ish'), summarize('warm')] });
})();
