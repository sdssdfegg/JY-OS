/**
 * PHASE-1 Repositories — V1.1.3 six entities + association tables.
 * All queries parameterized; no dynamic SQL from IPC input.
 */
import { randomUUID } from 'node:crypto';
import type { DatabaseService } from './database';
import {
  canTransitionTask, canTransitionResult,
  type Task, type ChainNode, type Asset, type ResultAsset,
  type ChannelSelection, type RequestAttempt, type RequestAttemptResult,
  type TaskStatus, type ResultStatus
} from './entities';

function now(): string { return new Date().toISOString(); }
function id(prefix: string): string { return `${prefix}_${randomUUID()}`; }
function j(v: unknown): string { return JSON.stringify(v); }

export class Repositories {
  private svc: DatabaseService;
  constructor(svc: DatabaseService) { this.svc = svc; }
  private get db() { return this.svc.raw; }

  // ---- Task ----
  createTask(input: { type: string; requestSnapshot: unknown; expectedCount?: number; costEstimate?: string | null }): Task {
    const t: Task = {
      taskId: id('task'), type: input.type, requestSnapshot: j(input.requestSnapshot),
      status: 'queued', progress: 0, resultCount: 0, expectedCount: input.expectedCount ?? 0,
      retryCount: 0, costEstimate: input.costEstimate ?? null, actualCost: null,
      createdAt: now(), updatedAt: now()
    };
    this.db.prepare(`INSERT INTO tasks (taskId,type,requestSnapshot,currentSelectionSnapshot,status,progress,resultCount,expectedCount,retryCount,costEstimate,actualCost,createdAt,updatedAt)
      VALUES (@taskId,@type,@requestSnapshot,NULL,@status,@progress,@resultCount,@expectedCount,@retryCount,@costEstimate,@actualCost,@createdAt,@updatedAt)`).run(t);
    return t;
  }

  getTask(taskId: string): Task | undefined {
    return this.db.prepare('SELECT * FROM tasks WHERE taskId=?').get(taskId) as unknown as Task | undefined;
  }

  listTasks(): Task[] {
    return this.db.prepare('SELECT * FROM tasks ORDER BY createdAt DESC').all() as unknown as Task[];
  }

  updateTaskStatus(taskId: string, to: TaskStatus): void {
    const t = this.getTask(taskId);
    if (!t) throw new Error('Task not found');
    if (!canTransitionTask(t.status, to)) throw new Error(`Illegal task transition: ${t.status} -> ${to}`);
    this.db.prepare('UPDATE tasks SET status=?, updatedAt=? WHERE taskId=?').run(to, now(), taskId);
  }

  setCurrentSelectionSnapshot(taskId: string, snapshot: unknown): void {
    // Display-only snapshot; NOT the history source (V1.1.3).
    this.db.prepare('UPDATE tasks SET currentSelectionSnapshot=?, updatedAt=? WHERE taskId=?')
      .run(j(snapshot), now(), taskId);
  }

  // ---- ChainNode (1—1 Task) ----
  createChainNode(input: {
    chainId: string; kind: ChainNode['kind']; taskId: string;
    commandId?: string | null; inputAssetIds?: string[]; parentNodeIds?: string[];
    modelId?: string | null; channelId?: string | null; params?: unknown;
  }): ChainNode {
    if (this.getChainNodeByTask(input.taskId)) throw new Error('ChainNode already exists for task (1—1)');
    const n: ChainNode = {
      id: id('node'), chainId: input.chainId, kind: input.kind,
      commandId: input.commandId ?? null,
      inputAssetIds: j(input.inputAssetIds ?? []), parentNodeIds: j(input.parentNodeIds ?? []),
      taskId: input.taskId, resultAssetIds: '[]',
      modelId: input.modelId ?? null, channelId: input.channelId ?? null,
      params: input.params == null ? null : j(input.params),
      version: 1, status: 'active', costInfo: null, createdAt: now()
    };
    this.db.prepare(`INSERT INTO chain_nodes (id,chainId,kind,commandId,inputAssetIds,parentNodeIds,taskId,resultAssetIds,modelId,channelId,params,version,status,costInfo,createdAt)
      VALUES (@id,@chainId,@kind,@commandId,@inputAssetIds,@parentNodeIds,@taskId,@resultAssetIds,@modelId,@channelId,@params,@version,@status,@costInfo,@createdAt)`).run(n);
    return n;
  }

  getChainNode(nodeId: string): ChainNode | undefined {
    return this.db.prepare('SELECT * FROM chain_nodes WHERE id=?').get(nodeId) as unknown as ChainNode | undefined;
  }
  getChainNodeByTask(taskId: string): ChainNode | undefined {
    return this.db.prepare('SELECT * FROM chain_nodes WHERE taskId=?').get(taskId) as unknown as ChainNode | undefined;
  }
  listChainNodes(chainId: string): ChainNode[] {
    return this.db.prepare('SELECT * FROM chain_nodes WHERE chainId=? ORDER BY createdAt').all(chainId) as unknown as ChainNode[];
  }

  // ---- Asset ----
  createAsset(input: {
    kind: Asset['kind']; source: Asset['source']; projectId: string;
    fileRef?: string | null; textContent?: string | null; hash?: string | null;
    size?: number | null; width?: number | null; height?: number | null; duration?: number | null;
    chainId?: string | null; chainNodeId?: string | null; tags?: string[];
  }): Asset {
    const a: Asset = {
      id: id('asset'), kind: input.kind, source: input.source, projectId: input.projectId,
      fileRef: input.fileRef ?? null, textContent: input.textContent ?? null,
      hash: input.hash ?? null, size: input.size ?? null,
      width: input.width ?? null, height: input.height ?? null, duration: input.duration ?? null,
      chainId: input.chainId ?? null, chainNodeId: input.chainNodeId ?? null,
      tags: j(input.tags ?? []), createdAt: now()
    };
    this.db.prepare(`INSERT INTO assets (id,kind,fileRef,textContent,hash,size,width,height,duration,source,chainId,chainNodeId,projectId,tags,createdAt)
      VALUES (@id,@kind,@fileRef,@textContent,@hash,@size,@width,@height,@duration,@source,@chainId,@chainNodeId,@projectId,@tags,@createdAt)`).run(a);
    return a;
  }

  getAsset(assetId: string): Asset | undefined {
    return this.db.prepare('SELECT * FROM assets WHERE id=?').get(assetId) as unknown as Asset | undefined;
  }

  /** Delete guarded by reference count: only zero-ref assets may be deleted. */
  deleteAssetIfUnreferenced(assetId: string): boolean {
    const refs = (this.db.prepare('SELECT COUNT(*) AS n FROM asset_refs WHERE assetId=?').get(assetId) as { n: number }).n;
    if (refs > 0) return false;
    this.db.prepare('DELETE FROM assets WHERE id=?').run(assetId);
    return true;
  }

  addAssetRef(assetId: string, refType: string, refId: string): void {
    this.db.prepare('INSERT OR IGNORE INTO asset_refs (assetId,refType,refId,createdAt) VALUES (?,?,?,?)')
      .run(assetId, refType, refId, now());
  }
  removeAssetRef(assetId: string, refType: string, refId: string): void {
    this.db.prepare('DELETE FROM asset_refs WHERE assetId=? AND refType=? AND refId=?').run(assetId, refType, refId);
  }
  getAssetRefCount(assetId: string): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM asset_refs WHERE assetId=?').get(assetId) as { n: number }).n;
  }

  // ---- ResultAsset ----
  createResultAsset(input: {
    taskId: string; assetId: string; chainNodeId: string;
    status?: ResultStatus; errorCode?: string | null; costInfo?: string | null; previewRef?: string | null;
  }): ResultAsset {
    const r: ResultAsset = {
      resultId: id('result'), taskId: input.taskId, assetId: input.assetId,
      chainNodeId: input.chainNodeId, status: input.status ?? 'pending',
      errorCode: input.errorCode ?? null, costInfo: input.costInfo ?? null,
      previewRef: input.previewRef ?? null, createdAt: now()
    };
    this.db.prepare(`INSERT INTO result_assets (resultId,taskId,assetId,chainNodeId,status,errorCode,costInfo,previewRef,createdAt)
      VALUES (@resultId,@taskId,@assetId,@chainNodeId,@status,@errorCode,@costInfo,@previewRef,@createdAt)`).run(r);
    return r;
  }

  getResultAsset(resultId: string): ResultAsset | undefined {
    return this.db.prepare('SELECT * FROM result_assets WHERE resultId=?').get(resultId) as unknown as ResultAsset | undefined;
  }
  listResultsByTask(taskId: string): ResultAsset[] {
    return this.db.prepare('SELECT * FROM result_assets WHERE taskId=? ORDER BY createdAt').all(taskId) as unknown as ResultAsset[];
  }

  updateResultStatus(resultId: string, to: ResultStatus, errorCode?: string | null): void {
    const r = this.getResultAsset(resultId);
    if (!r) throw new Error('ResultAsset not found');
    if (!canTransitionResult(r.status, to)) throw new Error(`Illegal result transition: ${r.status} -> ${to}`);
    this.db.prepare('UPDATE result_assets SET status=?, errorCode=? WHERE resultId=?').run(to, errorCode ?? null, resultId);
  }

  // ---- ChannelSelection (Task 1—N, immutable) ----
  createChannelSelection(input: {
    taskId: string; modelId: string; channelId: string; selectedBy: ChannelSelection['selectedBy'];
    isInitial: boolean; authorizationId?: string | null; authorizedBy?: string | null;
  }): ChannelSelection {
    const s: ChannelSelection = {
      selectionId: id('sel'), taskId: input.taskId, modelId: input.modelId, channelId: input.channelId,
      selectedAt: now(), selectedBy: input.selectedBy, isInitial: input.isInitial ? 1 : 0,
      locked: 1, authorizationId: input.authorizationId ?? null,
      authorizedBy: input.authorizedBy ?? null, authorizedAt: input.authorizedBy ? now() : null
    };
    this.db.prepare(`INSERT INTO channel_selections (selectionId,taskId,modelId,channelId,selectedAt,selectedBy,isInitial,locked,authorizationId,authorizedBy,authorizedAt,createdAt)
      VALUES (@selectionId,@taskId,@modelId,@channelId,@selectedAt,@selectedBy,@isInitial,@locked,@authorizationId,@authorizedBy,@authorizedAt,@selectedAt)`).run(s);
    return s;
  }

  listSelections(taskId: string): ChannelSelection[] {
    return this.db.prepare('SELECT * FROM channel_selections WHERE taskId=? ORDER BY selectedAt').all(taskId) as unknown as ChannelSelection[];
  }

  // ---- RequestAttempt ----
  createRequestAttempt(input: {
    taskId: string; selectionId: string; modelId: string; channelId: string;
    idempotencyKey?: string | null; providerTaskId?: string | null;
  }): RequestAttempt {
    const s = this.db.prepare('SELECT * FROM channel_selections WHERE selectionId=?').get(input.selectionId) as unknown as ChannelSelection | undefined;
    if (!s || s.taskId !== input.taskId) throw new Error('selectionId does not belong to task');
    const a: RequestAttempt = {
      attemptId: id('attempt'), taskId: input.taskId, selectionId: input.selectionId,
      modelId: input.modelId, channelId: input.channelId, requestStage: 'submitted',
      idempotencyKey: input.idempotencyKey ?? null, submittedAt: now(), acceptedAt: null,
      completedAt: null, providerTaskId: input.providerTaskId ?? null,
      errorCode: null, costStatus: 'unknown', actualCost: null, createdAt: now()
    };
    this.db.prepare(`INSERT INTO request_attempts (attemptId,taskId,selectionId,modelId,channelId,requestStage,idempotencyKey,submittedAt,acceptedAt,completedAt,providerTaskId,errorCode,costStatus,actualCost,createdAt)
      VALUES (@attemptId,@taskId,@selectionId,@modelId,@channelId,@requestStage,@idempotencyKey,@submittedAt,@acceptedAt,@completedAt,@providerTaskId,@errorCode,@costStatus,@actualCost,@createdAt)`).run(a);
    return a;
  }

  getRequestAttempt(attemptId: string): RequestAttempt | undefined {
    return this.db.prepare('SELECT * FROM request_attempts WHERE attemptId=?').get(attemptId) as unknown as RequestAttempt | undefined;
  }
  listAttempts(taskId: string): RequestAttempt[] {
    return this.db.prepare('SELECT * FROM request_attempts WHERE taskId=? ORDER BY createdAt').all(taskId) as unknown as RequestAttempt[];
  }

  linkAttemptResult(input: RequestAttemptResult): void {
    this.db.prepare('INSERT OR IGNORE INTO request_attempt_results (attemptId,resultId,relation,createdAt) VALUES (@attemptId,@resultId,@relation,@createdAt)').run(input);
  }
  listAttemptResults(attemptId: string): RequestAttemptResult[] {
    return this.db.prepare('SELECT * FROM request_attempt_results WHERE attemptId=?').all(attemptId) as unknown as RequestAttemptResult[];
  }
  /** Trace which attempt generated a result. */
  listAttemptsForResult(resultId: string): RequestAttemptResult[] {
    return this.db.prepare('SELECT * FROM request_attempt_results WHERE resultId=?').all(resultId) as unknown as RequestAttemptResult[];
  }
}
