/**
 * PHASE-1 business IPC contracts — fixed channels only, Zod 4.6.7 validation.
 * No generic invoke / arbitrary SQL / generic FS access.
 */
import { z } from 'zod';

export const IPC_DB = {
  HEALTH: 'jyos:db:health',
  REPO_CALL: 'jyos:db:repo',
  ASSET_WRITE: 'jyos:asset:write',
  ASSET_READ: 'jyos:asset:read'
} as const;

/** Whitelist: repository methods callable from renderer (read-oriented + explicit creates). */
export const ALLOWED_REPO_METHODS = [
  'createTask', 'getTask', 'listTasks', 'updateTaskStatus', 'setCurrentSelectionSnapshot',
  'createChainNode', 'getChainNode', 'getChainNodeByTask', 'listChainNodes',
  'createAsset', 'getAsset', 'getAssetRefCount',
  'createResultAsset', 'getResultAsset', 'listResultsByTask', 'updateResultStatus',
  'createChannelSelection', 'listSelections',
  'createRequestAttempt', 'getRequestAttempt', 'listAttempts', 'linkAttemptResult',
  'listAttemptResults', 'listAttemptsForResult'
] as const;
export type AllowedRepoMethod = typeof ALLOWED_REPO_METHODS[number];

/** Permission matrix: repo method → required capability. */
export const REPO_PERMISSIONS: Record<AllowedRepoMethod, 'read' | 'write'> =
  Object.fromEntries(ALLOWED_REPO_METHODS.map(m => [m, m.startsWith('get') || m.startsWith('list') ? 'read' : 'write'])) as Record<AllowedRepoMethod, 'read' | 'write'>;

export const RepoCallSchema = z.object({
  method: z.enum(ALLOWED_REPO_METHODS),
  args: z.array(z.unknown()).max(12).default([])
}).strict();

export const AssetWriteSchema = z.object({
  bytes: z.array(z.number().int().min(0).max(255)).max(20 * 1024 * 1024),
  ext: z.string().regex(/^[a-z0-9]{1,8}$/i).optional()
}).strict();

export const AssetReadSchema = z.object({
  fileRef: z.string().regex(/^[0-9a-f-]{36}(\.[a-z0-9]{1,8})?$/i)
}).strict();

export interface DbHealthResult { ok: boolean; schemaVersion?: number; reason?: string }
export interface RepoCallResult { ok: boolean; result?: unknown; reason?: string }
export interface AssetWriteResult { ok: boolean; fileRef?: string; hash?: string; size?: number; reason?: string }
export interface AssetReadResult { ok: boolean; bytes?: number[]; reason?: string }

export interface Phase1DesktopApi {
  dbHealth: () => Promise<DbHealthResult>;
  repoCall: (req: { method: string; args?: unknown[] }) => Promise<RepoCallResult>;
  assetWrite: (req: { bytes: number[]; ext?: string }) => Promise<AssetWriteResult>;
  assetRead: (req: { fileRef: string }) => Promise<AssetReadResult>;
}
