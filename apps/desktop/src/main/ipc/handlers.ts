/**
 * PHASE-1 IPC handlers — registered only after sender trust check by main.ts.
 * All inputs Zod-validated; errors sanitized; no raw DB/file handles cross boundary.
 */
import { ipcMain } from 'electron';
import type { DbWorkerClient } from '../data/worker-client';
import {
  IPC_DB, RepoCallSchema, AssetWriteSchema, AssetReadSchema, REPO_PERMISSIONS,
  type DbHealthResult, type RepoCallResult, type AssetWriteResult, type AssetReadResult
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
    const perm = REPO_PERMISSIONS[parsed.data.method];
    if (!perm) { log('IPC_NOT_WHITELISTED', { method: parsed.data.method }); return { ok: false, reason: 'method not whitelisted' }; }
    try {
      const result = await worker.call<unknown>('repo', { method: parsed.data.method, args: parsed.data.args });
      return { ok: true, result };
    } catch (e) { log('DB_ERROR', { op: parsed.data.method }); return { ok: false, reason: sanitize(e) }; }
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
}
