/**
 * PHASE-0 shared SQLite gate test core.
 * Runs identically under Node and Electron main process.
 * NOT product code.
 */
const fs = require('node:fs');
const path = require('node:path');

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERT FAILED: ' + msg);
  console.log('  [PASS] ' + msg);
}

async function run(runtimeLabel, dataDir) {
  const Database = require('better-sqlite3');
  console.log('=== SQLite gate core @ ' + runtimeLabel + ' ===');
  console.log('runtime:', process.versions.electron ? 'Electron ' + process.versions.electron : 'Node ' + process.version);
  console.log('better-sqlite3 binding path:', Database.name);
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'phase0-test.sqlite');
  // Idempotent: start from a clean database on every run.
  for (const suffix of ['', '-wal', '-shm']) {
    const f = dbPath + suffix;
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
  const backupPath0 = path.join(dataDir, 'phase0-backup.sqlite');
  for (const suffix of ['', '-wal', '-shm']) {
    const f = backupPath0 + suffix;
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
  const db = new Database(dbPath);

  // 1) WAL mode (pragma returns an array of rows in better-sqlite3 v13)
  const journalRows = db.pragma('journal_mode = WAL');
  const journalMode = String(journalRows[0].journal_mode).toLowerCase();
  console.log('  journal_mode raw =', JSON.stringify(journalRows));
  assert(journalMode === 'wal', 'WAL mode enabled (journal_mode=' + journalMode + ')');
  const syncRows = db.pragma('synchronous');
  console.log('  synchronous =', syncRows[0].synchronous);

  // 2) init schema
  db.exec(`CREATE TABLE IF NOT EXISTS gate_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    payload TEXT,
    created_at TEXT NOT NULL
  );`);
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='gate_items'").all();
  assert(tables.length === 1, 'table initialized');

  // 3) CRUD
  const insert = db.prepare('INSERT INTO gate_items (name, payload, created_at) VALUES (?, ?, ?)');
  const i1 = insert.run('alpha', '{"k":1}', new Date().toISOString());
  const i2 = insert.run('beta', '{"k":2}', new Date().toISOString());
  assert(i1.changes === 1 && i2.changes === 1, 'INSERT two rows');
  const row = db.prepare('SELECT * FROM gate_items WHERE id = ?').get(i1.lastInsertRowid);
  assert(row && row.name === 'alpha' && row.payload === '{"k":1}', 'SELECT by id returns correct data');
  const upd = db.prepare('UPDATE gate_items SET payload = ? WHERE id = ?').run('{"k":99}', i1.lastInsertRowid);
  assert(upd.changes === 1, 'UPDATE row');
  const del = db.prepare('DELETE FROM gate_items WHERE id = ?').run(i2.lastInsertRowid);
  assert(del.changes === 1, 'DELETE row');
  const count = db.prepare('SELECT COUNT(*) AS n FROM gate_items').get().n;
  assert(count === 1, 'row count after CRUD = 1');

  // 4) transaction + exception rollback
  const tx = db.transaction((bad) => {
    db.prepare('INSERT INTO gate_items (name, payload, created_at) VALUES (?, ?, ?)').run('tx-ok', '{}', new Date().toISOString());
    if (bad) throw new Error('intentional rollback');
  });
  let caught = false;
  try { tx(true); } catch (e) { caught = /intentional rollback/.test(e.message); }
  assert(caught, 'transaction throws on intentional error');
  const txCount = db.prepare("SELECT COUNT(*) AS n FROM gate_items WHERE name='tx-ok'").get().n;
  assert(txCount === 0, 'transaction rolled back (no tx-ok row)');
  tx(false);
  const txCount2 = db.prepare("SELECT COUNT(*) AS n FROM gate_items WHERE name='tx-ok'").get().n;
  assert(txCount2 === 1, 'transaction committed on success');

  // 5) integrity check
  const integrityRows = db.pragma('integrity_check');
  assert(integrityRows[0].integrity_check === 'ok', 'integrity_check ok');

  // 6) backup (better-sqlite3 v13 online backup API returns a Promise)
  const backupPath = path.join(dataDir, 'phase0-backup.sqlite');
  await db.backup(backupPath);
  assert(fs.existsSync(backupPath) && fs.statSync(backupPath).size > 0, 'online backup file created');

  // Verify backup independently (compare against live source count after tx commits)
  const liveCount = db.prepare('SELECT COUNT(*) AS n FROM gate_items').get().n;
  const bdb = new Database(backupPath, { readonly: true });
  const bcount = bdb.prepare('SELECT COUNT(*) AS n FROM gate_items').get().n;
  assert(bcount === liveCount, 'backup contains same row count as source (source=' + liveCount + ', backup=' + bcount + ')');
  bdb.close();

  // 7) restore simulation: copy backup over a new path and open
  const restorePath = path.join(dataDir, 'phase0-restored.sqlite');
  fs.copyFileSync(backupPath, restorePath);
  const rdb = new Database(restorePath, { readonly: true });
  const rname = rdb.prepare('SELECT name FROM gate_items LIMIT 1').get().name;
  assert(rname === 'alpha', 'restored DB readable with expected data');
  rdb.close();

  const finalCount = db.prepare('SELECT COUNT(*) AS n FROM gate_items').get().n;
  db.close();
  console.log('=== GATE CORE RESULT: PASS @ ' + runtimeLabel + ' (final rows=' + finalCount + ') ===');
  return { runtime: runtimeLabel, finalCount, dbPath, backupPath, restorePath };
}

module.exports = { run };
