/**
 * R2-04 cold/warm startup — reads timing from app stdout (reliable in dev mode).
 * 3 cold-process + 3 warm launches; each waits for APP_UI_READY via stdout, then kills ALL electron.
 * NOT product code.
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, appendFileSync, existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';

const PROJ = process.cwd();
const EVID = join(PROJ, 'evidence-r2');
const VPORT = 5188, NODE = process.execPath;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = join(EVID, 'r2-04-startup.jsonl');
writeFileSync(OUT, '');
function rec(o) { const l = JSON.stringify(o); console.log(l); appendFileSync(OUT, l + '\n'); }
async function waitHttp(url, t = 30000) { const s = Date.now(); while (Date.now() - s < t) { try { if ((await fetch(url)).ok) return true; } catch {} await sleep(300); } return false; }
function killAll() { try { execSync('taskkill /F /IM electron.exe /T', { stdio: 'ignore' }); } catch {} try { execSync('taskkill /F /IM JYOS-Desktop-Spike.exe /T', { stdio: 'ignore' }); } catch {} }

async function launchOnce(kind, idx, PNPM) {
  killAll(); await sleep(2500);
  // Forge cleans .vite on start; sandbox delete-shim blocks it. Move aside before each launch.
  try { if (existsSync(join(PROJ, '.vite'))) renameSync(join(PROJ, '.vite'), join(PROJ, `.vite-r2s-${Date.now()}`)); } catch {}
  writeFileSync(join(PROJ, 'SELFTEST.flag'), '');
  writeFileSync(join(PROJ, 'CDP.flag'), '');
  writeFileSync(join(PROJ, 'UICHECK.flag'), '');
  const ext0 = Date.now();
  const SHIM = 'C:/Users/Windows/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/corepack/shims';
  const childEnv = { ...process.env, MAIN_WINDOW_VITE_DEV_SERVER_URL: `http://127.0.0.1:${VPORT}`, PATH: SHIM + ';' + (process.env.PATH || '') };
  const app = spawn(`"${PNPM}" start`, [], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'], env: childEnv, shell: true });
  let didFinish = null, uiReady = null;
  await new Promise((resolve) => {
    let buf = '';
    const onData = (d) => {
      buf += d.toString();
      const m1 = buf.match(/startup-did-finish-load elapsed_ms=(\d+)/);
      const m2 = buf.match(/"test":"APP_UI_READY"[^\n]*"elapsed_ms":(\d+)/);
      if (m1 && didFinish === null) didFinish = Number(m1[1]);
      if (m2 && uiReady === null) uiReady = Number(m2[1]);
      // UI ready may fire before did-finish-load; wait for both before resolving.
      if (didFinish !== null && uiReady !== null) resolve();
    };
    app.stdout.on('data', onData);
    app.stderr.on('data', onData);
    // Do NOT resolve on shell exit (pnpm.cmd may exit before Electron prints metrics);
    // only resolve when both metrics captured, or timeout.
    setTimeout(resolve, 20000);
  });
  const externalMs = Date.now() - ext0;
  try { app.kill('SIGTERM'); } catch {}
  killAll(); await sleep(2500);
  const row = {
    kind, run: idx,
    external_spawn_to_ui_ready_ms: externalMs,
    internal_module_to_did_finish_ms: didFinish,
    did_finish_to_ui_ready_ms: (didFinish !== null && uiReady !== null) ? uiReady - didFinish : null,
    app_ui_ready_from_start_ms: uiReady
  };
  rec(row);
  return row;
}

(async () => {
  const vite = spawn(NODE, [join(PROJ, 'node_modules/vite/bin/vite.js'), '--config', 'vite.renderer.config.ts', '--port', String(VPORT), '--strictPort', '--host', '127.0.0.1'], { cwd: PROJ, stdio: ['ignore', 'pipe', 'pipe'] });
  vite.stderr.on('data', () => {});
  if (!await waitHttp(`http://127.0.0.1:${VPORT}/`)) { rec({ error: 'vite fail' }); vite.kill(); process.exit(1); }
  const PNPM = 'C:/Users/Windows/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/corepack/shims/pnpm.cmd';
  const results = [];
  for (let i = 1; i <= 3; i++) results.push(await launchOnce('cold-process', i, PNPM));
  await sleep(2000);
  for (let i = 1; i <= 3; i++) results.push(await launchOnce('warm', i, PNPM));
  const summarize = (kind) => {
    const rows = results.filter(r => r.kind === kind && r.app_ui_ready_from_start_ms != null);
    const stat = (key) => { const a = rows.map(r => r[key]).filter(v => v != null); if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return { n: a.length, values: a, mean: Math.round(a.reduce((x, y) => x + y, 0) / a.length), median: s[Math.floor(s.length / 2)], min: s[0], max: s[s.length - 1] }; };
    return { kind, external_to_ui_ready: stat('external_spawn_to_ui_ready_ms'), internal_to_did_finish: stat('internal_module_to_did_finish_ms'), did_finish_to_ui_ready: stat('did_finish_to_ui_ready_ms'), ui_ready_from_start: stat('app_ui_ready_from_start_ms') };
  };
  rec({ summary: [summarize('cold-process'), summarize('warm')], environment: { machine: 'R1', osBuild: '26200', resolution: '1920x1080', session: 'Console', display: 'GameViewer/Oray virtual adapters', powerPlan: 'unknown', note: 'OS file cache NOT cleared; cold-process = all app processes killed before launch; Vite server shared' } });
  vite.kill('SIGTERM');
  setTimeout(() => process.exit(0), 1000);
})();
