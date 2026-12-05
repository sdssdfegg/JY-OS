/**
 * PHASE-1 automated integration tests (Node runtime, --experimental-strip-types).
 * Covers DB init/migration/WAL/CRUD/FK/tx/integrity/backup-restore, six-entity
 * associations, state transitions, ref counting, IPC Zod validation.
 * NOT product code. Original logs: tests/phase1-integration.log
 */
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const { DatabaseService } = await import('../src/main/data/database.ts');
const { Repositories } = await import('../src/main/data/repositories.ts');
const { AssetStore } = await import('../src/main/data/asset-store.ts');
const { canTransitionTask, canTransitionResult } = await import('../src/main/data/entities.ts');
const { RepoCallSchema, AssetWriteSchema, REPO_PERMISSIONS } = await import('../src/main/ipc/contracts.ts');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jyos-phase1-test-'));
let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; console.log('  [PASS] ' + name); }
  else { fail++; console.log('  [FAIL] ' + name); throw new Error('assert failed: ' + name); }
}

console.log('=== PHASE-1 integration tests @ ' + tmp + ' ===');
const svc = new DatabaseService(tmp);
svc.open();
ok(svc.getVersion() === 2, 'DB schema version = 2');
ok(svc.integrityCheck(), 'integrity check ok after init');

// Reopen (duplicate startup) — service opens once; simulate by close+open
svc.close();
svc.open();
ok(svc.getVersion() === 2, 'reopen keeps schema version v2 (no double migration)');

const repos = new Repositories(svc);
const assets = new AssetStore(svc);

// ---- Task + ChainNode 1:1 ----
const task = repos.createTask({ type: 'image.generate', requestSnapshot: { prompt: 'test' }, expectedCount: 3 });
ok(repos.getTask(task.taskId)?.taskId === task.taskId, 'Task CRUD: get');
ok(repos.listTasks().length === 1, 'Task CRUD: list');
const node = repos.createChainNode({ chainId: 'chain-1', kind: 'generation', taskId: task.taskId, inputAssetIds: [], parentNodeIds: [] });
ok(repos.getChainNodeByTask(task.taskId)?.id === node.id, 'ChainNode 1—1 Task');
let dupNode = false;
try { repos.createChainNode({ chainId: 'chain-1', kind: 'generation', taskId: task.taskId }); } catch { dupNode = true; }
ok(dupNode, 'ChainNode duplicate for same task rejected (1—1)');

// ---- ChannelSelection 1—N + immutable ----
const sel1 = repos.createChannelSelection({ taskId: task.taskId, modelId: 'm1', channelId: 'official', selectedBy: 'user', isInitial: true });
const sel2 = repos.createChannelSelection({ taskId: task.taskId, modelId: 'm1', channelId: 'relay', selectedBy: 'user', isInitial: false, authorizationId: 'auth-1', authorizedBy: 'user' });
ok(repos.listSelections(task.taskId).length === 2, 'Task 1—N ChannelSelection (initial + authorized)');
ok(sel2.authorizationId === 'auth-1' && sel2.authorizedBy === 'user', 'cross-channel selection records authorization');
ok(sel1.locked === 1 && sel2.locked === 1, 'each selection locked (immutable)');
repos.setCurrentSelectionSnapshot(task.taskId, { display: 'relay' });
ok(repos.getTask(task.taskId)?.currentSelectionSnapshot?.includes('display'), 'currentSelectionSnapshot display-only stored');

// ---- RequestAttempt ----
const attempt = repos.createRequestAttempt({ taskId: task.taskId, selectionId: sel1.selectionId, modelId: 'm1', channelId: 'official' });
ok(repos.getRequestAttempt(attempt.attemptId)?.requestStage === 'submitted', 'RequestAttempt created with stage=submitted');
let badSel = false;
try { repos.createRequestAttempt({ taskId: 'task_other', selectionId: sel1.selectionId, modelId: 'm1', channelId: 'official' }); } catch { badSel = true; }
ok(badSel, 'RequestAttempt rejects selectionId not belonging to task');

// ---- Asset + ResultAsset + RequestAttemptResult (0—N results) ----
const a1 = repos.createAsset({ kind: 'image', source: 'generated', projectId: 'p1', hash: 'h1' });
const a2 = repos.createAsset({ kind: 'image', source: 'generated', projectId: 'p1', hash: 'h2' });
const r1 = repos.createResultAsset({ taskId: task.taskId, assetId: a1.id, chainNodeId: node.id, status: 'succeeded' });
const r2 = repos.createResultAsset({ taskId: task.taskId, assetId: a2.id, chainNodeId: node.id, status: 'failed', errorCode: 'E_TIMEOUT' });
ok(repos.listResultsByTask(task.taskId).length === 2, 'Task 1—N ResultAsset');
ok(repos.getResultAsset(r1.resultId)?.assetId === a1.id, 'ResultAsset 1—1 Asset');
repos.linkAttemptResult({ attemptId: attempt.attemptId, resultId: r1.resultId, relation: 'generated', createdAt: new Date().toISOString() });
repos.linkAttemptResult({ attemptId: attempt.attemptId, resultId: r2.resultId, relation: 'generated', createdAt: new Date().toISOString() });
ok(repos.listAttemptResults(attempt.attemptId).length === 2, 'RequestAttempt 0—N ResultAsset via RequestAttemptResult');
ok(repos.listAttemptsForResult(r1.resultId).length === 1, 'ResultAsset traces back to RequestAttempt');

// Retry: new attempt + retry_target + retry_result(new id) on same task/node
const a3 = repos.createAsset({ kind: 'image', source: 'generated', projectId: 'p1', hash: 'h3' });
const r3 = repos.createResultAsset({ taskId: task.taskId, assetId: a3.id, chainNodeId: node.id, status: 'succeeded' });
const attempt2 = repos.createRequestAttempt({ taskId: task.taskId, selectionId: sel1.selectionId, modelId: 'm1', channelId: 'official' });
repos.linkAttemptResult({ attemptId: attempt2.attemptId, resultId: r2.resultId, relation: 'retry_target', createdAt: new Date().toISOString() });
repos.linkAttemptResult({ attemptId: attempt2.attemptId, resultId: r3.resultId, relation: 'retry_result', createdAt: new Date().toISOString() });
ok(r3.resultId !== r2.resultId && r3.taskId === task.taskId && r3.chainNodeId === node.id, 'retry success = new ResultAsset ID, same Task+ChainNode');
ok(repos.getResultAsset(r2.resultId)?.status === 'failed', 'failed history preserved');
ok(repos.listAttempts(task.taskId).length === 2, 'retry creates new RequestAttempt, original preserved');

// ---- State transitions ----
ok(canTransitionTask('queued', 'running') && canTransitionTask('running', 'unknown') && canTransitionTask('unknown', 'reconcile_required'), 'Task legal transitions');
ok(!canTransitionTask('succeeded', 'running') && !canTransitionTask('cancelled', 'queued'), 'Task illegal transitions rejected');
ok(canTransitionResult('pending', 'succeeded') && !canTransitionResult('succeeded', 'pending') && !canTransitionResult('failed', 'pending'), 'Result transitions (succeeded never regenerate; failed kept)');
repos.updateTaskStatus(task.taskId, 'running');
repos.updateTaskStatus(task.taskId, 'partial_succeeded');
ok(repos.getTask(task.taskId)?.status === 'partial_succeeded', 'partial_succeeded status persisted');
let illegal = false;
try { repos.updateTaskStatus(task.taskId, 'queued'); } catch { illegal = true; }
ok(illegal, 'illegal status transition rejected by repository');

// ---- FK constraints ----
let fk = false;
try { repos.createResultAsset({ taskId: 'no-such-task', assetId: 'no-asset', chainNodeId: 'no-node' }); } catch { fk = true; }
ok(fk, 'foreign key constraints enforced');

// ---- Asset ref count + safe delete ----
repos.addAssetRef(a1.id, 'canvas_node', 'cn-1');
ok(repos.getAssetRefCount(a1.id) === 1, 'asset ref count incremented');
ok(repos.deleteAssetIfUnreferenced(a1.id) === false, 'referenced asset cannot be deleted');
repos.removeAssetRef(a1.id, 'canvas_node', 'cn-1');
ok(repos.getAssetRefCount(a1.id) === 0, 'asset ref count decremented');

// ---- AssetStore path traversal ----
const w = assets.write(Buffer.from('hello-asset'), 'png');
ok(w.hash.length === 64 && w.size === Buffer.from('hello-asset').length, 'asset write returns sha256 + size');
ok(assets.read(w.fileRef).toString() === 'hello-asset', 'asset read roundtrip');
let traversal = false;
try { assets.resolve('../secret'); } catch { traversal = true; }
ok(traversal, 'path traversal blocked');

// ---- Transaction rollback ----
let rolledBack = false;
try {
  svc.transaction(() => {
    repos.createTask({ type: 'tx-test', requestSnapshot: {} });
    throw new Error('rollback');
  });
} catch { rolledBack = true; }
ok(rolledBack && repos.listTasks().filter(t => t.type === 'tx-test').length === 0, 'transaction rollback leaves no partial writes');

// ---- Backup + restore (WAL-safe) ----
const backup = await svc.backup('test');
const backupPath = path.join(svc.getPaths().backupDir, backup.backupName);
ok(fs.existsSync(backupPath), 'WAL-safe backup created (name-only API)');
svc.close();
await svc.restore(backup.backupName);
ok(svc.integrityCheck(), 'integrity check ok after restore');
ok(repos.listTasks().length === 1, 'data intact after restore');

// ---- IPC Zod validation ----
ok(RepoCallSchema.safeParse({ method: 'getTask', args: ['task_x'] }).success, 'valid repo call accepted by Zod');
ok(!RepoCallSchema.safeParse({ method: 'executeSql', args: [] }).success, 'arbitrary SQL method rejected by whitelist');
ok(!RepoCallSchema.safeParse({ method: 'getTask', args: [], extra: 1 }).success, 'strict schema rejects extra fields');
ok(!AssetWriteSchema.safeParse({ bytes: [999] }).success, 'invalid asset bytes rejected');
ok(REPO_PERMISSIONS.getTask === 'read' && REPO_PERMISSIONS.createTask === 'write', 'permission matrix distinguishes read/write');

svc.close();
console.log(`=== RESULT: ${pass} PASS / ${fail} FAIL ===`);
fs.writeFileSync(path.join(tmp, 'RESULT.txt'), `PASS=${pass} FAIL=${fail}`);
if (fail > 0) process.exit(1);
