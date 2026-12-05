/**
 * PHASE-1-R2 fault-injection tests: orphan recovery, WAL-safe rollback, association UPDATE guards.
 * Run: node --experimental-strip-types --import ./tests/ts-resolve-loader.mjs tests/phase1-r2.test.mjs
 * NOT product code.
 */
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const { DatabaseService } = await import('../src/main/data/database.ts');
const { Repositories } = await import('../src/main/data/repositories.ts');
const { AssetStore } = await import('../src/main/data/asset-store.ts');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jyos-r2-'));
let pass = 0, fail = 0;
function ok(c, n) { if (c) { pass++; console.log('  [PASS] ' + n); } else { fail++; console.log('  [FAIL] ' + n); } }
function section(n) { console.log('\n--- ' + n + ' ---'); }

console.log('=== PHASE-1-R2 fault-injection tests @ ' + tmp + ' ===');
const svc = new DatabaseService(tmp);
svc.open();
const repos = new Repositories(svc);
const assets = new AssetStore(svc);
ok(svc.getVersion() === 3, 'schema v3 (staging tracking + UPDATE guards)');

// ================= R2-1: orphan file real recovery =================
section('R2-1 orphan file real recovery');
const w = assets.write(Buffer.from('orphan-real-delete'), 'png');
const orphanPath = assets.resolve(w.fileRef);
// Register an orphan intent as deleteAsset would (DB record already removed).
svc.raw.prepare('INSERT INTO orphan_files (fileRef, assetId, reason, createdAt) VALUES (?,?,?,?)')
  .run(w.fileRef, 'asset_orphan_test', 'disk_delete_failed', new Date().toISOString());
ok(fs.existsSync(orphanPath), 'orphan file exists on disk before recovery');

// Fault injection #1: turn the file into a directory -> unlink fails on Windows.
fs.unlinkSync(orphanPath);
fs.mkdirSync(orphanPath);
const r1 = assets.recoverOrphans();
ok(r1.failed === 1 && r1.remaining === 1, 'first recovery: delete fails, record RETAINED');
ok(fs.existsSync(orphanPath), 'orphan path still present after failed delete');

// Second recovery: replace directory with a real file -> delete succeeds.
fs.rmdirSync(orphanPath);
fs.writeFileSync(orphanPath, Buffer.from('orphan-real-delete'));
const r2 = assets.recoverOrphans();
ok(r2.recovered === 1 && r2.remaining === 0, 'second recovery: file actually deleted, record CLEARED');
ok(!fs.existsSync(orphanPath), 'orphan file is GONE from disk');

// Re-referenced file must NOT be deleted.
const w2 = assets.write(Buffer.from('re-adopted'), 'png');
const p2 = assets.resolve(w2.fileRef);
const liveAsset = repos.createAsset({ kind: 'image', source: 'upload', projectId: 'p', fileRef: w2.fileRef });
svc.raw.prepare('INSERT INTO orphan_files (fileRef, assetId, reason, createdAt) VALUES (?,?,?,?)')
  .run(w2.fileRef, 'asset_old', 'disk_delete_failed', new Date().toISOString());
const r3 = assets.recoverOrphans();
ok(r3.reReferenced === 1 && r3.remaining === 0 && fs.existsSync(p2), 're-referenced orphan: record cleared, FILE KEPT');

// Path traversal in an orphan record must be retained, not deleted.
svc.raw.prepare('INSERT INTO orphan_files (fileRef, assetId, reason, createdAt) VALUES (?,?,?,?)')
  .run('../evil.bin', 'asset_x', 'disk_delete_failed', new Date().toISOString());
const r4 = assets.recoverOrphans();
ok(r4.failed === 1 && r4.remaining === 1, 'unsafe orphan path stays tracked (no outside deletion)');
svc.raw.prepare('DELETE FROM orphan_files WHERE fileRef=?').run('../evil.bin');

// Orphan-record write failure compensation: drop table -> insert fails -> DB delete must roll back.
section('R2-1 orphan-record write failure compensation');
const w3 = assets.write(Buffer.from('compensation-test'), 'png');
const p3 = assets.resolve(w3.fileRef);
const a3 = repos.createAsset({ kind: 'image', source: 'upload', projectId: 'p', fileRef: w3.fileRef });
svc.raw.exec('DROP TABLE orphan_files');
const comp = assets.deleteAsset(a3.id);
ok(comp.deleted === false && comp.reason === 'db_error', 'orphan write failure -> delete reports db_error');
ok(repos.getAsset(a3.id) !== undefined && fs.existsSync(p3), 'transaction rollback: DB record AND file intact (no untraceable orphan)');
svc.raw.exec(`CREATE TABLE orphan_files (fileRef TEXT PRIMARY KEY, assetId TEXT, reason TEXT NOT NULL, createdAt TEXT NOT NULL)`);

// ================= R2-3: association UPDATE guards =================
section('R2-3 association UPDATE guards');
const taskA = repos.createTask({ type: 'image.gen', requestSnapshot: {} });
const taskB = repos.createTask({ type: 'image.gen', requestSnapshot: {} });
const nodeA = repos.createChainNode({ chainId: 'c1', kind: 'generation', taskId: taskA.taskId });
const assetA = repos.createAsset({ kind: 'image', source: 'generated', projectId: 'p' });
const resultA = repos.createResultAsset({ taskId: taskA.taskId, assetId: assetA.id, chainNodeId: nodeA.id });
const selA = repos.createChannelSelection({ taskId: taskA.taskId, modelId: 'm1', channelId: 'official', selectedBy: 'user', isInitial: true });
const attA = repos.createRequestAttempt({ taskId: taskA.taskId, selectionId: selA.selectionId, modelId: 'm1', channelId: 'official' });
repos.linkAttemptResult({ attemptId: attA.attemptId, resultId: resultA.resultId, relation: 'generated', createdAt: new Date().toISOString() });

// Cross-task attempt/result setup
const nodeB = repos.createChainNode({ chainId: 'c2', kind: 'generation', taskId: taskB.taskId });
const assetB = repos.createAsset({ kind: 'image', source: 'generated', projectId: 'p' });
const resultB = repos.createResultAsset({ taskId: taskB.taskId, assetId: assetB.id, chainNodeId: nodeB.id });
const attB = repos.createRequestAttempt({ taskId: taskB.taskId, selectionId: repos.createChannelSelection({ taskId: taskB.taskId, modelId: 'm1', channelId: 'official', selectedBy: 'user', isInitial: true }).selectionId, modelId: 'm1', channelId: 'official' });

let updBadRel = false;
try { svc.raw.prepare('UPDATE request_attempt_results SET relation=? WHERE attemptId=? AND resultId=?').run('bogus', attA.attemptId, resultA.resultId); } catch { updBadRel = true; }
ok(updBadRel, 'UPDATE relation to illegal value REJECTED by DB trigger');

let updCrossResult = false;
try { svc.raw.prepare('UPDATE request_attempt_results SET resultId=? WHERE attemptId=? AND resultId=?').run(resultB.resultId, attA.attemptId, resultA.resultId); } catch { updCrossResult = true; }
ok(updCrossResult, 'UPDATE resultId to cross-Task result REJECTED');

let updCrossAttempt = false;
try { svc.raw.prepare('UPDATE request_attempt_results SET attemptId=? WHERE attemptId=? AND resultId=?').run(attB.attemptId, attA.attemptId, resultA.resultId); } catch { updCrossAttempt = true; }
ok(updCrossAttempt, 'UPDATE attemptId to cross-Task attempt REJECTED');

// Legal UPDATE still works (relation within frozen enum, same Task).
let legalUpd = false;
try { svc.raw.prepare('UPDATE request_attempt_results SET relation=? WHERE attemptId=? AND resultId=?').run('retry_result', attA.attemptId, resultA.resultId); legalUpd = true; } catch {}
ok(legalUpd, 'legal relation UPDATE (generated->retry_result, same Task) accepted');

// Parent taskId update guard.
let guardAttempt = false;
try { svc.raw.prepare('UPDATE request_attempts SET taskId=? WHERE attemptId=?').run(taskB.taskId, attA.attemptId); } catch { guardAttempt = true; }
ok(guardAttempt, 'RequestAttempt taskId update that breaks association REJECTED');
let guardResult = false;
try { svc.raw.prepare('UPDATE result_assets SET taskId=? WHERE resultId=?').run(taskB.taskId, resultA.resultId); } catch { guardResult = true; }
ok(guardResult, 'ResultAsset taskId update that breaks association REJECTED');

// ================= R2-2: WAL-safe rollback =================
section('R2-2 WAL-safe restore rollback (order fixed per audit)');
const walPath = path.join(tmp, 'jyos-data', 'jyos.sqlite-wal');

// (1) Create the OLD backup FIRST. backup() checkpoints WAL internally (TRUNCATE),
//     so this backup does NOT contain the marker we write afterwards.
const bk = await svc.backup('r2wal');
ok(bk.backupName.startsWith('jyos-r2wal-'), 'step1: old backup created BEFORE marker');
const walSizeAfterBackup = fs.existsSync(walPath) ? fs.statSync(walPath).size : 0;
ok(walSizeAfterBackup === 0, 'step1: backup() checkpointed WAL to 0 bytes before marker');

// (2) Write the NEW committed marker AFTER the backup — its data lives only in WAL.
// (3) No checkpoint() and no close() from here until restore() is injected.
const marker = repos.createTask({ type: 'wal.marker', requestSnapshot: { committed: 'in-wal' }, expectedCount: 1 });
const committedTaskId = marker.taskId;
const walSizeWithMarker = fs.existsSync(walPath) ? fs.statSync(walPath).size : 0;
ok(fs.existsSync(walPath) && walSizeWithMarker > 0, 'step4: WAL exists and is NON-EMPTY with uncheckpointed marker');
ok(walSizeWithMarker > walSizeAfterBackup, 'step4: WAL grew after marker write (committed data only in WAL)');

// Fault injection: make getVersion throw exactly once inside restore, after the swap.
const originalGetVersion = svc.getVersion.bind(svc);
let injected = false;
svc.getVersion = () => {
  if (!injected) { injected = true; throw new Error('INJECTED restore failure after swap'); }
  return originalGetVersion();
};
let restoreFailed = false;
try { await svc.restore(bk.backupName); } catch { restoreFailed = true; }
svc.getVersion = originalGetVersion;
ok(restoreFailed && injected, 'step5: restore failure injected during post-swap verification');
ok(svc.integrityCheck(), 'step6: integrity_check OK after WAL-safe rollback');
const tasksAfter = repos.listTasks();
// The restore target was the OLD backup (before marker). If rollback had used a raw
// main-file copy instead of the SQLite backup API, the uncheckpointed marker would
// be lost. Its survival proves the staging snapshot included committed WAL pages.
ok(tasksAfter.some(t => t.taskId === committedTaskId),
  'step6: marker (written only to WAL after backup) SURVIVES rollback -> WAL committed data NOT lost');
ok(svc.getVersion() === 3, 'step6: schema version 3 after rollback');

// staging cleanup tracking table exists (may be empty when cleanup succeeded).
const stagingRows = svc.raw.prepare('SELECT COUNT(*) AS n FROM restore_staging').get();
ok(stagingRows.n >= 0, 'restore_staging tracking table present (cleanup failures are trackable)');

svc.close();
console.log(`\n=== R2 RESULT: ${pass} PASS / ${fail} FAIL ===`);
fs.writeFileSync(path.join(tmp, 'RESULT.txt'), `PASS=${pass} FAIL=${fail}`);
if (fail > 0) process.exit(1);
