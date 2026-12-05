/**
 * PHASE-1 domain entities — V1.1.3 frozen architecture.
 * Field definitions are transcribed from:
 *   - Data-Task §5/§6A/§6C (Task, ResultAsset, RequestAttempt, RequestAttemptResult)
 *   - Creative-Continuity §2 (ChainNode, Asset)
 *   - Model-Channel §2 (ChannelSelection)
 * No invented fields/states/relations beyond the frozen docs.
 */

export type TaskType = string; // frozen docs use `type` without a closed enum
export type TaskStatus =
  | 'queued' | 'running' | 'succeeded' | 'partial_succeeded'
  | 'failed' | 'cancelled' | 'unknown' | 'reconcile_required' | 'retry_wait';
export type ResultStatus = 'pending' | 'succeeded' | 'failed' | 'cancelled';
export type RequestStage =
  | 'submitted' | 'submitting' | 'accepted' | 'result_returned' | 'timeout' | 'status_query';
export type CostStatus = 'unknown' | 'not_charged' | 'charged' | 'refunded';
export type AttemptResultRelation = 'generated' | 'retry_target' | 'retry_result';
export type ChainNodeKind = 'source' | 'generation' | 'composition' | 'edit';
export type AssetKind = 'image' | 'video' | 'text' | 'reference';
export type AssetSource = 'upload' | 'generated' | 'derived';
export type SelectedBy = 'user' | 'agent';

export interface Task {
  taskId: string;
  type: TaskType;
  requestSnapshot: string;      // JSON snapshot
  currentSelectionSnapshot?: string | null; // display-only, not source of truth (V1.1.3)
  status: TaskStatus;
  progress: number;
  resultCount: number;
  expectedCount: number;
  retryCount: number;
  costEstimate?: string | null;
  actualCost?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChainNode {
  id: string;
  chainId: string;
  kind: ChainNodeKind;
  commandId?: string | null;
  inputAssetIds: string;        // JSON string[]
  parentNodeIds: string;        // JSON string[]
  taskId: string;               // ChainNode 1—1 Task
  resultAssetIds: string;       // JSON string[] (managed via ResultAsset.chainNodeId)
  modelId?: string | null;
  channelId?: string | null;
  params?: string | null;       // JSON
  version: number;
  status: string;
  costInfo?: string | null;
  createdAt: string;
}

export interface Asset {
  id: string;
  kind: AssetKind;
  fileRef?: string | null;      // relative file reference for binary assets
  textContent?: string | null;
  hash?: string | null;
  size?: number | null;
  width?: number | null;
  height?: number | null;
  duration?: number | null;
  source: AssetSource;
  chainId?: string | null;
  chainNodeId?: string | null;
  projectId: string;
  tags?: string | null;         // JSON string[]
  createdAt: string;
}

export interface ResultAsset {
  resultId: string;
  taskId: string;
  assetId: string;              // 1—1 Asset
  chainNodeId: string;
  status: ResultStatus;
  errorCode?: string | null;
  costInfo?: string | null;
  previewRef?: string | null;
  createdAt: string;
}

export interface ChannelSelection {
  selectionId: string;
  taskId: string;
  modelId: string;
  channelId: string;
  selectedAt: string;
  selectedBy: SelectedBy;
  isInitial: number;            // boolean as 0/1
  locked: number;               // always 1; each selection immutable
  authorizationId?: string | null;
  authorizedBy?: string | null;
  authorizedAt?: string | null;
}

export interface RequestAttempt {
  attemptId: string;
  taskId: string;
  selectionId: string;          // 1—1 ChannelSelection
  modelId: string;
  channelId: string;
  requestStage: RequestStage;
  idempotencyKey?: string | null;
  submittedAt?: string | null;
  acceptedAt?: string | null;
  completedAt?: string | null;
  providerTaskId?: string | null;
  errorCode?: string | null;
  costStatus: CostStatus;
  actualCost?: string | null;
  createdAt: string;
}

export interface RequestAttemptResult {
  attemptId: string;
  resultId: string;
  relation: AttemptResultRelation;
  createdAt: string;
}

/** Frozen legal status transitions (Data-Task §6 / §6A / §6C). */
export const TASK_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  queued: ['running', 'cancelled'],
  running: ['succeeded', 'partial_succeeded', 'failed', 'cancelled', 'unknown', 'retry_wait'],
  retry_wait: ['queued', 'cancelled'],
  unknown: ['reconcile_required'],
  reconcile_required: ['succeeded', 'failed', 'queued'],
  succeeded: [],
  // partial_succeeded has no outgoing transition explicitly defined in frozen docs.
  // Kept terminal until ChatGPT decides; see gap list in delivery report.
  partial_succeeded: [],
  failed: ['queued'],           // "running → failed → queued（用户手动重试，同渠道）" — from running via failed
  cancelled: []
};

export const RESULT_TRANSITIONS: Record<ResultStatus, ResultStatus[]> = {
  pending: ['succeeded', 'failed', 'cancelled'],
  succeeded: [],                // succeeded results never regenerate
  failed: [],                   // failure history kept; retry creates NEW ResultAsset
  cancelled: []
};

export function canTransitionTask(from: TaskStatus, to: TaskStatus): boolean {
  return TASK_TRANSITIONS[from]?.includes(to) ?? false;
}
export function canTransitionResult(from: ResultStatus, to: ResultStatus): boolean {
  return RESULT_TRANSITIONS[from]?.includes(to) ?? false;
}
