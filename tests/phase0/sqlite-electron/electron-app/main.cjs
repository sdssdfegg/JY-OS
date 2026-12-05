/**
 * PHASE-0 Electron main-process SQLite gate. NOT product code.
 * Uses the project's existing Electron 45.5.0 binary (apps/desktop/node_modules/electron).
 */
const path = require('node:path');
const { app, ipcMain, BrowserWindow } = require('electron');
const { run } = require('./sqlite-test-core.cjs');

const dataDir = path.join(__dirname, '..', 'data-electron');
const log = [];
const origLog = console.log;
console.log = (...args) => { log.push(args.join(' ')); origLog(...args); };

app.whenReady().then(async () => {
  let result = 'FAIL';
  let error = '';
  try {
    await run('electron', dataDir);
    result = 'PASS';
  } catch (e) {
    error = e && e.stack ? e.stack : String(e);
    origLog('GATE ERROR:', error);
  }
  log.push('=== FINAL: ' + result + ' ===');
  require('node:fs').writeFileSync(
    path.join(__dirname, '..', 'electron-gate-result.json'),
    JSON.stringify({ result, error, log, versions: process.versions }, null, 2)
  );
  app.quit();
}).catch((e) => {
  origLog('APP READY ERROR', e);
  app.quit();
});
