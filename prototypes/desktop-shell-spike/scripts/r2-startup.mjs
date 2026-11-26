/**
 * R2-04 cold/warm startup dataset: 3 cold-process + 3 warm launches.
 * Each run: dev app starts, main writes DID_FINISH_LOAD + APP_UI_READY (both elapsed from START_TS).
 * Metrics: external spawn -> APP_UI_READY (approx), internal module->did-finish-load, did-finish-load->APP_UI_READY.
 * NOT product code.
 */
import { spawn } from 'node:child_process';
import { writeFileSync, existsSync, readFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

const PROJ = process.cwd();
const EVID = join(PROJ, 'evidence-r2');
const PORT = 9333, VPORT = 5188, NODE = process.execPath;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = join(EVID, 'r2-04-startup.jsonl');
writeFileSync(OUT, '');
function rec(o) { const l = JSON.stringify(o); console.log(l); appendFileSync(OUT, l + '\n'); }

async function waitHttp(url, t = 30000) { const s = Date.now(); while (Date.now() - s < t) { try { if ((await fetch(url)).ok) return true; } catch {} await sleep(300); } return false; }

// one launch; reads per-run evidence file produced by main (UICHECK.flag content = path)
async function launchOnce(kind, idx, vite, PNPM) {
  const evFile = join(EVID, `r2-04-${kind}-${idx}.jsonl`);
  writeFileSync(evFile, '');
  writeFileSync(join(PROJ, 'UICHECK.flag'), evFile); // main writes DID_FINISH_LOAD + APP_UI_READY here
  writeFileSync(join(PROJ, 'SELFTEST.flag'), '');
  writeFileSync(join(PROJ, 'CDP.flag'), '');
  const ext0 = Date.now();
  const app = spawn(`"${PNPM}" start`, [], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, MAIN_WINDOW_VITE_DEV_SERVER_URL: `http://127.0.0.1:${VPORT}` }, shell: true });
  let out = '';
  app.stdout.on('data', d => { out += d.toString(); });
  let didFinish = null, uiReady = null;
  const t0 = Date.now();
  while (Date.now() - t0 < 30000) {
    if (existsSync(evFile)) {
      const txt = readFileSync(evFile, 'utf8');
      const m1 = txt.match(/DID_FINISH_LOAD[^\n]*"elapsed_ms":(\d+)/);
      const m2 = txt.match(/APP_UI_READY[^\n]*"elapsed_ms":(\d+)/);
      if (m1) didFinish = Number(m1[1]);
      if (m2) uiReady = Number(m2[1]);
      if (didFinish !== null && uiReady !== null) break;
    }
    await sleep(200);
  }
  const externalMs = Date.now() - ext0;
  if (!app.killed) app.kill('SIGTERM');
  await sleep(1500);
  const row = {
    kind, run: idx,
    external_spawn_to_ui_ready_ms: externalMs,
    internal_module_to_did_finish_ms: didFinish,
    did_finish_to_ui_ready_ms: (didFinish !== null && uiReady !== null) ? uiReady - didFinish : null,
    app_ui_ready_from_start_ms: uiReady,
    raw_evidence: evFile
  };
  rec(row);
  return row;
}

(async () => {
  // Vite dev server shared across all launches (warm HTTP server; OS cache NOT cleared, no claim of cold cache).
  const vite = spawn(NODE, [join(PROJ, 'node_modules/vite/bin/vite.js'), '--config', 'vite.renderer.config.ts', '--port', String(VPORT), '--strictPort', '--host', '127.0.0.1'], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'] });
  vite.stderr.on('data', () => {});
  if (!await waitHttp(`http://127.0.0.1:${VPORT}/`)) { rec({ error: 'vite fail' }); vite.kill(); process.exit(1); }
  const PNPM = 'C:/Users/Windows/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/corepack/shims/pnpm.cmd';
  const results = [];
  // cold-process: first launch after no app process running (Vite server already up, so not cold HTTP)
  for (let i = 1; i <= 3; i++) results.push(await launchOnce('cold-process', i, vite, PNPM));
  await sleep(3000);
  // warm: immediate relaunch in same Windows session, resources already accessed
  for (let i = 1; i <= 3; i++) results.push(await launchOnce('warm', i, vite, PNPM));

  const summarize = (kind) => {
    const rows = results.filter(r => r.kind === kind && r.app_ui_ready_from_start_ms != null);
    const stat = (key) => { const a = rows.map(r => r[key]).filter(v => v != null); if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return { n: a.length, values: a, mean: Math.round(a.reduce((x, y) => x + y, 0) / a.length), median: s[Math.floor(s.length / 2)], min: s[0], max: s[s.length - 1] }; };
    return { kind, external_to_ui_ready: stat('external_spawn_to_ui_ready_ms'), internal_to_did_finish: stat('internal_module_to_did_finish_ms'), did_finish_to_ui_ready: stat('did_finish_to_ui_ready_ms') };
  };
  rec({ summary: [summarize('cold-process'), summarize('warm')], environment: { machine: 'R1', osBuild: '26200', resolution: '1920x1080', session: 'Console', display: 'GameViewer/Oray virtual adapters present', powerPlan: 'unknown', note: 'OS file cache NOT cleared; cold-process = all app processes exited before launch; Vite dev server shared' } });
  vite.kill('SIGTERM');
  setTimeout(() => process.exit(0), 1000);
})();
