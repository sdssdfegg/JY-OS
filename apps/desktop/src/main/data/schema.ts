/**
 * PHASE-1 database schema — V1.1.3 frozen entities.
 * Column names use camelCase to match entity interfaces (better-sqlite3 row objects).
 * Migration is append-only: schema_version table + versioned steps.
 */

export const SCHEMA_VERSION = 3;

export const SCHEMA_V1 = `
CREATE TABLE IF NOT EXISTS schema_version (
  version INTEGER PRIMARY KEY,
  appliedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  taskId TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  requestSnapshot TEXT NOT NULL,
  currentSelectionSnapshot TEXT,
  status TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  resultCount INTEGER NOT NULL DEFAULT 0,
  expectedCount INTEGER NOT NULL DEFAULT 0,
  retryCount INTEGER NOT NULL DEFAULT 0,
  costEstimate TEXT,
  actualCost TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_created ON tasks(createdAt);

-- ChainNode 1—1 Task (taskId UNIQUE), ChainNode 1—N ResultAsset (via resultAssets.chainNodeId)
CREATE TABLE IF NOT EXISTS chain_nodes (
  id TEXT PRIMARY KEY,
  chainId TEXT NOT NULL,
  kind TEXT NOT NULL,
  commandId TEXT,
  inputAssetIds TEXT NOT NULL DEFAULT '[]',
  parentNodeIds TEXT NOT NULL DEFAULT '[]',
  taskId TEXT NOT NULL UNIQUE REFERENCES tasks(taskId) ON DELETE RESTRICT,
  resultAssetIds TEXT NOT NULL DEFAULT '[]',
  modelId TEXT,
  channelId TEXT,
  params TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL,
  costInfo TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_nodes_chain ON chain_nodes(chainId);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  fileRef TEXT,
  textContent TEXT,
  hash TEXT,
  size INTEGER,
  width INTEGER,
  height INTEGER,
  duration INTEGER,
  source TEXT NOT NULL,
  chainId TEXT,
  chainNodeId TEXT REFERENCES chain_nodes(id) ON DELETE SET NULL,
  projectId TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_assets_hash ON assets(hash);
CREATE INDEX IF NOT EXISTS idx_assets_project ON assets(projectId);

CREATE TABLE IF NOT EXISTS result_assets (
  resultId TEXT PRIMARY KEY,
  taskId TEXT NOT NULL REFERENCES tasks(taskId) ON DELETE RESTRICT,
  assetId TEXT NOT NULL UNIQUE REFERENCES assets(id) ON DELETE RESTRICT,
  chainNodeId TEXT NOT NULL REFERENCES chain_nodes(id) ON DELETE RESTRICT,
  status TEXT NOT NULL,
  errorCode TEXT,
  costInfo TEXT,
  previewRef TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_results_task ON result_assets(taskId);
CREATE INDEX IF NOT EXISTS idx_results_node ON result_assets(chainNodeId);
CREATE INDEX IF NOT EXISTS idx_results_status ON result_assets(status);

-- Task 1—N ChannelSelection; initial + later authorized selections all retained
CREATE TABLE IF NOT EXISTS channel_selections (
  selectionId TEXT PRIMARY KEY,
  taskId TEXT NOT NULL REFERENCES tasks(taskId) ON DELETE RESTRICT,
  modelId TEXT NOT NULL,
  channelId TEXT NOT NULL,
  selectedAt TEXT NOT NULL,
  selectedBy TEXT NOT NULL,
  isInitial INTEGER NOT NULL,
  locked INTEGER NOT NULL DEFAULT 1,
  authorizationId TEXT,
  authorizedBy TEXT,
  authorizedAt TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_selections_task ON channel_selections(taskId);

CREATE TABLE IF NOT EXISTS request_attempts (
  attemptId TEXT PRIMARY KEY,
  taskId TEXT NOT NULL REFERENCES tasks(taskId) ON DELETE RESTRICT,
  selectionId TEXT NOT NULL REFERENCES channel_selections(selectionId) ON DELETE RESTRICT,
  modelId TEXT NOT NULL,
  channelId TEXT NOT NULL,
  requestStage TEXT NOT NULL,
  idempotencyKey TEXT,
  submittedAt TEXT,
  acceptedAt TEXT,
  completedAt TEXT,
  providerTaskId TEXT,
  errorCode TEXT,
  costStatus TEXT NOT NULL,
  actualCost TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attempts_task ON request_attempts(taskId);
CREATE INDEX IF NOT EXISTS idx_attempts_selection ON request_attempts(selectionId);
CREATE UNIQUE INDEX IF NOT EXISTS idx_attempts_idem ON request_attempts(idempotencyKey) WHERE idempotencyKey IS NOT NULL;

-- RequestAttempt 0—N ResultAsset; ResultAsset 1—N RequestAttempt (via RequestAttemptResult)
CREATE TABLE IF NOT EXISTS request_attempt_results (
  attemptId TEXT NOT NULL REFERENCES request_attempts(attemptId) ON DELETE RESTRICT,
  resultId TEXT NOT NULL REFERENCES result_assets(resultId) ON DELETE RESTRICT,
  relation TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  PRIMARY KEY (attemptId, resultId, relation)
);
CREATE INDEX IF NOT EXISTS idx_rar_result ON request_attempt_results(resultId);

-- Asset reference counting (P0-3 deletion rules)
CREATE TABLE IF NOT EXISTS asset_refs (
  assetId TEXT NOT NULL REFERENCES assets(id) ON DELETE RESTRICT,
  refType TEXT NOT NULL,          -- canvas_node | chain_input | other
  refId TEXT NOT NULL,            -- referencing entity id (cross-domain, no FK)
  createdAt TEXT NOT NULL,
  PRIMARY KEY (assetId, refType, refId)
);
CREATE INDEX IF NOT EXISTS idx_refs_ref ON asset_refs(refType, refId);
`;

/**
 * v2 (PHASE-1-R1): cross-table association invariants enforced in the database,
 * not only by callers. Triggers only — no table rebuild, no new business states.
 */
export const SCHEMA_V2 = `
-- R1-3.1: ResultAsset.taskId must equal its ChainNode.taskId (1—1 Task/ChainNode).
CREATE TRIGGER IF NOT EXISTS trg_result_same_task_insert
BEFORE INSERT ON result_assets FOR EACH ROW
WHEN NOT EXISTS (SELECT 1 FROM chain_nodes n WHERE n.id = NEW.chainNodeId AND n.taskId = NEW.taskId)
BEGIN
  SELECT RAISE(ABORT, 'ResultAsset taskId must match ChainNode taskId');
END;
CREATE TRIGGER IF NOT EXISTS trg_result_same_task_update
BEFORE UPDATE OF taskId, chainNodeId ON result_assets FOR EACH ROW
WHEN NOT EXISTS (SELECT 1 FROM chain_nodes n WHERE n.id = NEW.chainNodeId AND n.taskId = NEW.taskId)
BEGIN
  SELECT RAISE(ABORT, 'ResultAsset taskId must match ChainNode taskId');
END;
-- R1-3.2: RequestAttempt.modelId/channelId must match its ChannelSelection snapshot.
CREATE TRIGGER IF NOT EXISTS trg_attempt_selection_match_insert
BEFORE INSERT ON request_attempts FOR EACH ROW
WHEN NOT EXISTS (SELECT 1 FROM channel_selections s
  WHERE s.selectionId = NEW.selectionId AND s.modelId = NEW.modelId AND s.channelId = NEW.channelId)
BEGIN
  SELECT RAISE(ABORT, 'RequestAttempt model/channel must match ChannelSelection');
END;
CREATE TRIGGER IF NOT EXISTS trg_attempt_selection_match_update
BEFORE UPDATE OF selectionId, modelId, channelId ON request_attempts FOR EACH ROW
WHEN NOT EXISTS (SELECT 1 FROM channel_selections s
  WHERE s.selectionId = NEW.selectionId AND s.modelId = NEW.modelId AND s.channelId = NEW.channelId)
BEGIN
  SELECT RAISE(ABORT, 'RequestAttempt model/channel must match ChannelSelection');
END;
-- R1-3.3 & 3.4: RequestAttemptResult links same-task Attempt/Result; relation is from frozen enum.
CREATE TRIGGER IF NOT EXISTS trg_rar_same_task_relation
BEFORE INSERT ON request_attempt_results FOR EACH ROW
WHEN NEW.relation NOT IN ('generated','retry_target','retry_result')
  OR NOT EXISTS (SELECT 1 FROM request_attempts a, result_assets r
    WHERE a.attemptId = NEW.attemptId AND r.resultId = NEW.resultId AND a.taskId = r.taskId)
BEGIN
  SELECT RAISE(ABORT, 'RequestAttemptResult: invalid relation or cross-task attempt/result');
END;
-- R1-2: track files whose DB record was removed but disk delete failed (no untraceable orphans).
CREATE TABLE IF NOT EXISTS orphan_files (
  fileRef TEXT PRIMARY KEY,
  assetId TEXT,
  reason TEXT NOT NULL,
  createdAt TEXT NOT NULL
);
`;

/**
 * v3 (PHASE-1-R2):
 *  - R2-2: track staging files that could not be cleaned after restore.
 *  - R2-3: close the UPDATE hole on request_attempt_results and guard parent
 *    taskId updates that would invalidate existing associations. No new states.
 */
export const SCHEMA_V3 = `
CREATE TABLE IF NOT EXISTS restore_staging (
  filePath TEXT PRIMARY KEY,
  reason TEXT NOT NULL,
  createdAt TEXT NOT NULL
);

-- R2-3.1: UPDATE of the association fields must satisfy the same invariant as INSERT.
CREATE TRIGGER IF NOT EXISTS trg_rar_same_task_relation_update
BEFORE UPDATE OF attemptId, resultId, relation ON request_attempt_results FOR EACH ROW
WHEN NEW.relation NOT IN ('generated','retry_target','retry_result')
  OR NOT EXISTS (SELECT 1 FROM request_attempts a, result_assets r
    WHERE a.attemptId = NEW.attemptId AND r.resultId = NEW.resultId AND a.taskId = r.taskId)
BEGIN
  SELECT RAISE(ABORT, 'RequestAttemptResult UPDATE: invalid relation or cross-task link');
END;

-- R2-3.2: parent taskId updates that would orphan an existing association are rejected.
CREATE TRIGGER IF NOT EXISTS trg_attempt_task_update_guard
BEFORE UPDATE OF taskId ON request_attempts FOR EACH ROW
WHEN EXISTS (SELECT 1 FROM request_attempt_results rar
  JOIN result_assets r ON r.resultId = rar.resultId
  WHERE rar.attemptId = OLD.attemptId AND r.taskId != NEW.taskId)
BEGIN
  SELECT RAISE(ABORT, 'RequestAttempt taskId update would break an existing association');
END;
CREATE TRIGGER IF NOT EXISTS trg_result_task_update_guard
BEFORE UPDATE OF taskId ON result_assets FOR EACH ROW
WHEN EXISTS (SELECT 1 FROM request_attempt_results rar
  JOIN request_attempts a ON a.attemptId = rar.attemptId
  WHERE rar.resultId = OLD.resultId AND a.taskId != NEW.taskId)
BEGIN
  SELECT RAISE(ABORT, 'ResultAsset taskId update would break an existing association');
END;
`;

export const MIGRATIONS: Array<{ version: number; sql: string }> = [
  { version: 1, sql: SCHEMA_V1 },
  { version: 2, sql: SCHEMA_V2 },
  { version: 3, sql: SCHEMA_V3 }
];
