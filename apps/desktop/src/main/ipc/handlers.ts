/**
 * PHASE-1-R1 IPC handlers — registered only after sender trust check by main.ts.
 * R1-1: exact per-method args validation. R1-2/R1-4: delete/backup/restore are
 * worker-internal fixed ops; renderer never supplies counts or file paths.
 */
import { ipcMain } from 'electron';
import type { DbWorkerClient } from '../data/worker-client';
import {
  IPC_DB, RepoCallSchema, parseRepoArgs, AssetWriteSchema, AssetReadSchema,
  AssetDeleteSchema, BackupSchema, RestoreSchema, REPO_PERMISSIONS,
  type AllowedRepoMethod,
  type DbHealthResult, type RepoCallResult, type AssetWriteResult, type AssetReadResult,
  type AssetDeleteResult, type BackupResult, type RestoreResult
} from './contracts';

type TrustCheck = (event: Electron.IpcMainInvokeEvent) => boolean;
type LogFn = (event: string, detail?: unknown) => void;

function sanitize(e: unknown): string {
  if (e instanceof Error) return e.message.slice(0, 200);
  return 'internal error';
}

export function registerPhase1Ipc(
  worker: DbWorkerClient,
  isTrustedSender: TrustCheck,
  log: LogFn
): void {
  ipcMain.handle(IPC_DB.HEALTH, async (event): Promise<DbHealthResult> => {
    if (!isTrustedSender(event)) { log('IPC_REJECTED', { channel: IPC_DB.HEALTH }); return { ok: false, reason: 'untrusted sender' }; }
    try {
      const v = await worker.call<{ version: number }>('open');
      return { ok: true, schemaVersion: v.version };
    } catch (e) { log('DB_ERROR', { op: 'health' }); return { ok: false, reason: sanitize(e) }; }
  });

  ipcMain.handle(IPC_DB.REPO_CALL, async (event, raw: unknown): Promise<RepoCallResult> => {
    if (!isTrustedSender(event)) { log('IPC_REJECTED', { channel: IPC_DB.REPO_CALL }); return { ok: false, reason: 'untrusted sender' }; }
    const parsed = RepoCallSchema.safeParse(raw);
    if (!parsed.success) { log('IPC_INVALID_ARGS', { channel: IPC_DB.REPO_CALL }); return { ok: false, reason: 'invalid arguments' }; }
    const method = parsed.data.method as AllowedRepoMethod;
    if (!REPO_PERMISSIONS[method]) { log('IPC_NOT_WHITELISTED', { method }); return { ok: false, reason: 'method not whitelisted' }; }
    // R1-1: exact args validation per method — not generic z.unknown().
    const args = parseRepoArgs(method, parsed.data.args);
    if (!args.ok) { log('IPC_INVALID_ARGS', { channel: IPC_DB.REPO_CALL, method }); return { ok: false, reason: 'invalid arguments for method' }; }
    try {
      const result = await worker.call<unknown>('repo', { method, args: args.args });
      return { ok: true, result };
    } catch (e) { log('DB_ERROR', { op: method }); return { ok: false, reason: sanitize(e) }; }
  });

  ipcMain.handle(IPC_DB.ASSET_WRITE, async (event, raw: unknown): Promise<AssetWriteResult> => {
    if (!isTrustedSender(event)) { log('IPC_REJECTED', { channel: IPC_DB.ASSET_WRITE }); return { ok: false, reason: 'untrusted sender' }; }
    const parsed = AssetWriteSchema.safeParse(raw);
    if (!parsed.success) { log('IPC_INVALID_ARGS', { channel: IPC_DB.ASSET_WRITE }); return { ok: false, reason: 'invalid arguments' }; }
    try {
      const r = await worker.call<{ fileRef: string; hash: string; size: number }>('assetWrite', parsed.data);
      return { ok: true, ...r };
    } catch (e) { log('DB_ERROR', { op: 'assetWrite' }); return { ok: false, reason: sanitize(e) }; }
  });

  ipcMain.handle(IPC_DB.ASSET_READ, async (event, raw: unknown): Promise<AssetReadResult> => {
    if (!isTrustedSender(event)) { log('IPC_REJECTED', { channel: IPC_DB.ASSET_READ }); return { ok: false, reason: 'untrusted sender' }; }
    const parsed = AssetReadSchema.safeParse(raw);
    if (!parsed.success) { log('IPC_INVALID_ARGS', { channel: IPC_DB.ASSET_READ }); return { ok: false, reason: 'invalid arguments' }; }
    try {
      const r = await worker.call<{ bytes: number[] }>('assetRead', parsed.data);
      return { ok: true, bytes: r.bytes };
    } catch (e) { log('DB_ERROR', { op: 'assetRead' }); return { ok: false, reason: sanitize(e) }; }
  });

  // R1-2: worker queries real ref count; renderer CANNOT pass a count.
  ipcMain.handle(IPC_DB.ASSET_DELETE, async (event, raw: unknown): Promise<AssetDeleteResult> => {
    if (!isTrustedSender(event)) { log('IPC_REJECTED', { channel: IPC_DB.ASSET_DELETE }); return { ok: false, reason: 'untrusted sender' }; }
    const parsed = AssetDeleteSchema.safeParse(raw);
    if (!parsed.success) { log('IPC_INVALID_ARGS', { channel: IPC_DB.ASSET_DELETE }); return { ok: false, reason: 'invalid arguments' }; }
    try {
      const r = await worker.call<{ deleted: boolean; refCount: number }>('assetDelete', parsed.data);
      return { ok: true, ...r };
    } catch (e) { log('DB_ERROR', { op: 'assetDelete' }); return { ok: false, reason: sanitize(e) }; }
  });

  // R1-4: fixed backup/restore ops; no file paths from renderer.
  ipcMain.handle(IPC_DB.BACKUP, async (event, raw: unknown): Promise<BackupResult> => {
    if (!isTrustedSender(event)) { log('IPC_REJECTED', { channel: IPC_DB.BACKUP }); return { ok: false, reason: 'untrusted sender' }; }
    const parsed = raw == null ? { success: true, data: {} } : BackupSchema.safeParse(raw);
    if (!parsed.success) { log('IPC_INVALID_ARGS', { channel: IPC_DB.BACKUP }); return { ok: false, reason: 'invalid arguments' }; }
    try {
      const r = await worker.call<{ backupName: string }>('backup', parsed.data ?? {});
      return { ok: true, ...r };
    } catch (e) { log('DB_ERROR', { op: 'backup' }); return { ok: false, reason: sanitize(e) }; }
  });

  ipcMain.handle(IPC_DB.RESTORE, async (event, raw: unknown): Promise<RestoreResult> => {
    if (!isTrustedSender(event)) { log('IPC_REJECTED', { channel: IPC_DB.RESTORE }); return { ok: false, reason: 'untrusted sender' }; }
    const parsed = RestoreSchema.safeParse(raw);
    if (!parsed.success) { log('IPC_INVALID_ARGS', { channel: IPC_DB.RESTORE }); return { ok: false, reason: 'invalid arguments' }; }
    try {
      const r = await worker.call<{ restored: boolean; version: number; integrity: boolean }>('restore', parsed.data);
      return { ok: true, ...r };
    } catch (e) { log('DB_ERROR', { op: 'restore' }); return { ok: false, reason: sanitize(e) }; }
  });
}
