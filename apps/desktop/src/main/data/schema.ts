/**
 * PHASE-1 database schema — V1.1.3 frozen entities.
 * Column names use camelCase to match entity interfaces (better-sqlite3 row objects).
 * Migration is append-only: schema_version table + versioned steps.
 */

export const SCHEMA_VERSION = 1;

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

export const MIGRATIONS: Array<{ version: number; sql: string }> = [
  { version: 1, sql: SCHEMA_V1 }
];
