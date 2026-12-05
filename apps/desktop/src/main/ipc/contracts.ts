/**
 * PHASE-1-R1 business IPC contracts — fixed channels only, Zod 4.6.7 validation.
 * R1-1: every whitelisted repository method has an exact args schema
 * (count/type/required fields/format/length). No generic z.unknown() for business methods.
 */
import { z } from 'zod';

export const IPC_DB = {
  HEALTH: 'jyos:db:health',
  REPO_CALL: 'jyos:db:repo',
  ASSET_WRITE: 'jyos:asset:write',
  ASSET_READ: 'jyos:asset:read',
  ASSET_DELETE: 'jyos:asset:delete',
  BACKUP: 'jyos:db:backup',
  RESTORE: 'jyos:db:restore'
} as const;

/** Whitelist: repository methods callable from renderer. Delete is NOT callable (R1-2). */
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

export const REPO_PERMISSIONS: Record<AllowedRepoMethod, 'read' | 'write'> =
  Object.fromEntries(ALLOWED_REPO_METHODS.map(m => [m, m.startsWith('get') || m.startsWith('list') ? 'read' : 'write'])) as Record<AllowedRepoMethod, 'read' | 'write'>;

// ---- Reusable primitives (frozen-architecture field formats) ----
const id = (prefix: string) => z.string().regex(new RegExp(`^${prefix}_[0-9a-f-]{8,}$`, 'i'), `invalid ${prefix} id`).max(128);
const TaskId = id('task');
const NodeId = id('node');
const AssetId = id('asset');
const ResultId = id('result');
const SelId = id('sel');
const AttemptId = id('attempt');
const Hash = z.string().regex(/^[0-9a-f]{64}$/i);

const TaskStatusEnum = z.enum(['queued', 'running', 'succeeded', 'partial_succeeded', 'failed', 'cancelled', 'unknown', 'reconcile_required', 'retry_wait']);
const ResultStatusEnum = z.enum(['pending', 'succeeded', 'failed', 'cancelled']);
const RelationEnum = z.enum(['generated', 'retry_target', 'retry_result']);
const ChainKindEnum = z.enum(['source', 'generation', 'composition', 'edit']);
const AssetKindEnum = z.enum(['image', 'video', 'text', 'reference']);
const AssetSourceEnum = z.enum(['upload', 'generated', 'derived']);
const SelectedByEnum = z.enum(['user', 'agent']);
const JsonObj = z.record(z.string(), z.unknown());
const StrArray = z.array(z.string().max(256)).max(500);

/** Exact args tuple per method. Strict tuple length rejects extra/missing args. */
export const REPO_ARGS_SCHEMAS = {
  createTask: z.tuple([z.object({
    type: z.string().min(1).max(128),
    requestSnapshot: JsonObj,
    expectedCount: z.number().int().min(0).max(10000).optional(),
    costEstimate: z.string().max(256).nullable().optional()
  }).strict()]),
  getTask: z.tuple([TaskId]),
  listTasks: z.tuple([]),
  updateTaskStatus: z.tuple([TaskId, TaskStatusEnum]),
  setCurrentSelectionSnapshot: z.tuple([TaskId, JsonObj]),
  createChainNode: z.tuple([z.object({
    chainId: z.string().min(1).max(128),
    kind: ChainKindEnum,
    taskId: TaskId,
    commandId: z.string().max(128).nullable().optional(),
    inputAssetIds: StrArray.optional(),
    parentNodeIds: StrArray.optional(),
    modelId: z.string().max(128).nullable().optional(),
    channelId: z.string().max(128).nullable().optional(),
    params: JsonObj.optional()
  }).strict()]),
  getChainNode: z.tuple([NodeId]),
  getChainNodeByTask: z.tuple([TaskId]),
  listChainNodes: z.tuple([z.string().min(1).max(128)]),
  createAsset: z.tuple([z.object({
    kind: AssetKindEnum,
    source: AssetSourceEnum,
    projectId: z.string().min(1).max(128),
    fileRef: z.string().regex(/^[0-9a-f-]{36}(\.[a-z0-9]{1,8})?$/i).nullable().optional(),
    textContent: z.string().max(20000).nullable().optional(),
    hash: Hash.nullable().optional(),
    size: z.number().int().nonnegative().nullable().optional(),
    width: z.number().int().nonnegative().nullable().optional(),
    height: z.number().int().nonnegative().nullable().optional(),
    duration: z.number().int().nonnegative().nullable().optional(),
    chainId: z.string().max(128).nullable().optional(),
    chainNodeId: NodeId.nullable().optional(),
    tags: StrArray.optional()
  }).strict()]),
  getAsset: z.tuple([AssetId]),
  getAssetRefCount: z.tuple([AssetId]),
  createResultAsset: z.tuple([z.object({
    taskId: TaskId,
    assetId: AssetId,
    chainNodeId: NodeId,
    status: ResultStatusEnum.optional(),
    errorCode: z.string().max(64).nullable().optional(),
    costInfo: JsonObj.nullable().optional(),
    previewRef: z.string().max(512).nullable().optional()
  }).strict()]),
  getResultAsset: z.tuple([ResultId]),
  listResultsByTask: z.tuple([TaskId]),
  updateResultStatus: z.tuple([ResultId, ResultStatusEnum, z.string().max(64).nullable().optional()]),
  createChannelSelection: z.tuple([z.object({
    taskId: TaskId,
    modelId: z.string().min(1).max(128),
    channelId: z.string().min(1).max(128),
    selectedBy: SelectedByEnum,
    isInitial: z.boolean(),
    authorizationId: z.string().max(128).nullable().optional(),
    authorizedBy: z.string().max(128).nullable().optional()
  }).strict()]),
  listSelections: z.tuple([TaskId]),
  createRequestAttempt: z.tuple([z.object({
    taskId: TaskId,
    selectionId: SelId,
    modelId: z.string().min(1).max(128),
    channelId: z.string().min(1).max(128),
    idempotencyKey: z.string().max(256).nullable().optional(),
    providerTaskId: z.string().max(256).nullable().optional()
  }).strict()]),
  getRequestAttempt: z.tuple([AttemptId]),
  listAttempts: z.tuple([TaskId]),
  linkAttemptResult: z.tuple([z.object({
    attemptId: AttemptId,
    resultId: ResultId,
    relation: RelationEnum,
    createdAt: z.string().datetime().optional()
  }).strict()]),
  listAttemptResults: z.tuple([AttemptId]),
  listAttemptsForResult: z.tuple([ResultId])
} satisfies Record<AllowedRepoMethod, z.ZodTuple>;

/** R1-1: parse args with the EXACT schema of the declared method. */
export function parseRepoArgs(method: AllowedRepoMethod, raw: unknown): { ok: true; args: unknown[] } | { ok: false } {
  const schema = (REPO_ARGS_SCHEMAS as Record<string, z.ZodTuple | undefined>)[method];
  if (!schema) return { ok: false };
  const parsed = schema.safeParse(Array.isArray(raw) ? raw : []);
  return parsed.success ? { ok: true, args: parsed.data as unknown[] } : { ok: false };
}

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

/** R1-2: delete is worker-internal; renderer supplies only assetId (never a ref count). */
export const AssetDeleteSchema = z.object({ assetId: AssetId }).strict();
/** R1-4: backup/restore are worker-internal fixed ops; NO renderer file paths. */
export const BackupSchema = z.object({ label: z.string().regex(/^[a-zA-Z0-9_-]{1,32}$/).optional() }).strict();
export const RestoreSchema = z.object({ backupName: z.string().regex(/^[a-zA-Z0-9_.-]{1,128}$/) }).strict();

export interface DbHealthResult { ok: boolean; schemaVersion?: number; reason?: string }
export interface RepoCallResult { ok: boolean; result?: unknown; reason?: string }
export interface AssetWriteResult { ok: boolean; fileRef?: string; hash?: string; size?: number; reason?: string }
export interface AssetReadResult { ok: boolean; bytes?: number[]; reason?: string }
export interface AssetDeleteResult { ok: boolean; deleted?: boolean; reason?: string; refCount?: number }
export interface BackupResult { ok: boolean; backupName?: string; reason?: string }
export interface RestoreResult { ok: boolean; restored?: boolean; version?: number; integrity?: boolean; reason?: string }

export interface Phase1DesktopApi {
  dbHealth: () => Promise<DbHealthResult>;
  repoCall: (req: { method: string; args?: unknown[] }) => Promise<RepoCallResult>;
  assetWrite: (req: { bytes: number[]; ext?: string }) => Promise<AssetWriteResult>;
  assetRead: (req: { fileRef: string }) => Promise<AssetReadResult>;
  assetDelete: (req: { assetId: string }) => Promise<AssetDeleteResult>;
  backup: (req?: { label?: string }) => Promise<BackupResult>;
  restore: (req: { backupName: string }) => Promise<RestoreResult>;
}
