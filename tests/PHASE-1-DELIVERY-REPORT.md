# JY-OS · STAGE1 · PHASE-1 持久化与领域数据底座 — 交付报告

- 分支：`feat/phase-1-persistence-foundation`
- 开发基线：`85e9d4ad3f526db2be824a62f1aabff879542cb4`（`phase-0-implementation-gate`）
- 父提交：`85e9d4a`（基线核实：远端/本地 HEAD 一致、工作区干净、UI-01/03/04 HEAD 均为祖先）
- 日期：2026-12-05
- 性质：正式开发（M1 持久化 / M2 安全 IPC / M3 领域数据模型）
- 证据类型：PASS / FAIL / NOT VERIFIED 严格区分

---

## 0. 结论摘要

| 模块 | 结论 | 关键证据 |
|---|---|---|
| 前置门禁：Utility Process + better-sqlite3 | **PASS** | 子进程加载 v13、WAL、读写、干净关闭、exit=0 |
| M1 持久化基础设施 | **PASS** | DB 初始化/迁移/WAL/Repository/事务/完整性/备份恢复；真实 userData 落盘 |
| M2 安全 IPC 扩展 | **PASS** | 固定通道 + Zod 校验 + 白名单 + 权限矩阵 + 来源校验；端到端拒绝非法调用 |
| M3 六实体领域模型 | **PASS** | 六实体 schema/Repository/状态迁移/关联/引用计数/快照，41 项集成测试 |
| Windows 真机（启动入口） | **PASS** | `启动 JY-OS.bat` 核心 dev-launch 启动成功，CDP 端到端 9 项 PASS，重启数据保留 |
| 正式安装包（asar）交付 | **NOT VERIFIED** | 隔离打包时 Electron zip 下载 fetch failed（网络环境），非代码问题；D7/U8 保持原状态 |

---

## 1. 基线核实（执行前实测）

- `origin/phase-0-implementation-gate` = `85e9d4a`（与任务书一致）；本地 HEAD 同值；工作区无已跟踪改动。
- UI-01 `b254b06`、UI-03 `069c4b8`、UI-04 `1345d00` HEAD 均为当前 HEAD 祖先；`apps/desktop/src` 与 UI-04 零差异；工作台关键文件存在。
- `main` = `44127a3`（旧治理基线，**未作为开发基线、未修改**）。
- 新分支 `feat/phase-1-persistence-foundation` 基于 `85e9d4a` 创建（非 main、非冻结架构分支、非 PHASE-0 分支）。

## 2. 新增依赖与许可证

| 依赖 | 版本 | 许可证 | 说明 |
|---|---|---|---|
| `better-sqlite3` | 13.2.0 | MIT | N-API 预构建；PHASE-0 已实测 Electron 45.5.0 兼容 |
| `zod` | 4.6.7 | MIT | IPC 输入校验 |
| `@types/better-sqlite3` | — | — | **未安装**（任务书仅允许两个依赖）；采用本地 `src/types/better-sqlite3.d.ts` 声明 |

`package.json` / `pnpm-lock.yaml` 仅新增上述两依赖（@tailwindcss/vite 位置变化为 pnpm 自动排序，无功能影响）。

## 3. Utility Process 单写者前置门禁（任务书 3.2）

`tests/phase1-utility-probe/`（隔离探针）：
- child 加载 better-sqlite3 13.2.0 → `journal_mode=wal` → 写入 `hello-utility` → 读回一致 → `db.close()` → exit code 0。
- 结果：`utility-probe-result.json` = **PASS**。
- 异常退出场景（`PHASE1_PROBE_CRASH=1`）：子进程以 code 7 退出，**数据库重新打开 integrity_check=ok、数据完整**（WAL 保障）。

**结论**：Utility Process 单写者架构兼容性验证通过，无需提交负责人裁决，未改变单写者架构。

## 4. 数据库结构与迁移（M1）

- 数据库位置：`app.getPath('userData')/jyos-data/jyos.sqlite`（WAL + `-wal` + `-shm`），资产目录 `jyos-data/assets/`，备份目录 `jyos-data/backups/`。
- `schema_version` 版本表 + append-only 迁移（当前 v1）；`SCHEMA_VERSION=1`，`MIGRATIONS=[{version:1, sql:SCHEMA_V1}]`。
- 9 张表：`schema_version`、`tasks`、`chain_nodes`、`assets`、`result_assets`、`channel_selections`、`request_attempts`、`request_attempt_results`、`asset_refs`；含主键/外键（RESTRICT/SET NULL）/索引/唯一约束（幂等键、result↔asset）。
- 关键实现：`database.ts`（open/migrate/integrity/backup 用 WAL checkpoint + v13 Promise backup/restore 前校验/close 时 checkpoint）、`schema.ts`、`repositories.ts`、`asset-store.ts`（UUID 命名、`wx` 冲突失败、正则 + 路径解析双重防穿越、引用计数守卫删除）。

## 5. 六实体关系说明（M3，V1.1.3 冻结）

- `Task 1—1 ChainNode`（`chain_nodes.taskId` UNIQUE）；`Task 1—N ResultAsset`；`ChainNode 1—N ResultAsset`（`result_assets.chainNodeId`）。
- `ResultAsset 1—1 Asset`（`assetId` UNIQUE FK）。
- `Task 1—N ChannelSelection`（初始 + 授权后续，均 `locked=1` 不覆盖）；`currentSelectionSnapshot` 仅展示快照。
- `RequestAttempt 1—1 ChannelSelection`（selectionId FK，创建时校验归属）；`RequestAttempt 0—N ResultAsset` 与 `ResultAsset 1—N RequestAttempt` 经 `request_attempt_results(attemptId,resultId,relation)`，relation ∈ `generated|retry_target|retry_result`。
- 重试：新 Attempt + 新 ResultAsset ID，仍归属原 Task + 原 ChainNode；失败历史保留不覆盖。
- 状态迁移：`TASK_TRANSITIONS`/`RESULT_TRANSITIONS` 仅实现冻结文档明确规定的迁移（如 `queued→running→unknown→reconcile_required`、`succeeded` 终态、失败结果不可回 pending）。**未自创规则**。

## 6. Repository 结构（M3）

`src/main/data/repositories.ts`，单一入口 `Repositories`（由 worker 实例化）：Task/ChainNode/Asset/ResultAsset/ChannelSelection/RequestAttempt 六组 CRUD + `linkAttemptResult`/`listAttemptsForResult` + `addAssetRef`/`removeAssetRef`/`getAssetRefCount`/`deleteAssetIfUnreferenced`。所有 SQL 参数化，无动态 SQL。

## 7. IPC 白名单与权限矩阵（M2）

- 固定通道：`jyos:db:health`、`jyos:db:repo`、`jyos:asset:write`、`jyos:asset:read`（preload 只暴露 `dbHealth/repoCall/assetWrite/assetRead` 四个方法，无 generic invoke）。
- 白名单：`ALLOWED_REPO_METHODS`（23 个方法）；权限矩阵：`get*/list*` = read，其余 = write。
- 校验：Zod 4.6.7 strict schema（拒绝额外字段、非法 method、非法字节）；来源校验复用现有 `isTrustedSender`（主窗口 webContents + origin + frame）。
- Renderer 不接触 SQLite/文件句柄；所有 DB 操作经 worker 消息；错误脱敏（message 截断 200 字符）。
- 端到端实测：非白名单 `executeSql` 被拒、非法 Zod 参数被拒（见 §9 CDP 证据）。

## 8. 自动化测试原始日志（PASS/FAIL）

| 测试 | 结果 | 日志 |
|---|---|---|
| 集成测试（DB/六实体/状态/引用计数/事务/备份/IPC schema） | **41 PASS / 0 FAIL** | `apps/desktop/tests/phase1-integration.log` |
| Electron 主进程 + 生产构建 worker（DB 创建/写入/重启保留/完整性） | **6 PASS / 0 FAIL** | `tests/phase1-electron-main-result.json` |
| Windows 真机 CDP 端到端（真实 renderer IPC） | **9 PASS / 0 FAIL** | `tests/phase1-cdp-e2e-result.json`、`tests/phase1-cdp-e2e.log` |
| Typecheck / Lint | **PASS / 0 errors** | `pnpm typecheck`、`pnpm lint` |

## 9. Windows 真机测试证据

- 启动入口：`启动 JY-OS.bat` 核心 `node scripts/dev-launch.mjs`。
- 日志 `tests/phase1-cdp-app.log`、`tests/phase1-windows-launch-full.log`：三入口构建成功（main/worker/preload）、CSP dev、RENDERER_MOUNTED、PING 成功。
- CDP 端到端（真实 renderer）：dbHealth OK（schema v1）→ createTask via IPC+worker → getTask 回读 → executeSql 拒绝 → 非法 Zod 参数拒绝 → DB 健康。
- 持久化：真实 userData `AppData/Roaming/jyos-desktop/jyos-data/jyos.sqlite`（+ wal/shm），9 张表，写入 task 存在，integrity=ok。
- **重启验证**：再次启动官方入口，通过 IPC `listTasks` 读回 **tasks=1**（PASS）。
- UI-01/03/04 无回归：工作台正常挂载、导航/模块注册表类型检查通过、原 PING 通道正常。

## 10. 未完成项目 / 风险 / 失败复现

| 项 | 状态 | 说明 |
|---|---|---|
| 正式安装包（asar）交付 | **NOT VERIFIED** | 隔离打包 `electron-forge package` 在 "Copying files" 阶段 `fetch failed`（@electron/get 下载 Electron zip 网络失败）；Vite 三入口构建均成功。复现：在 `tests/phase1-verify-forge/` 执行 `npx electron-forge package`。D7/U8 保持原状态。 |
| `partial_succeeded` 出边 | 实现受阻（未决） | 冻结文档未明确 `partial_succeeded → ?` 的合法迁移；当前实现为终态，未自创规则。提交负责人裁决。 |
| Renderer 主动 UI 调用持久化 | 未实现（本阶段范围外） | PHASE-1 只落地底座；界面接入属后续阶段，未擅自开发。 |
| 数据库迁移 v1→v2 | NOT VERIFIED（尚无 v2） | 迁移机制已实现（version 表 + append-only），但无 v2 可测；不编造。 |
| 安装包内 worker 路径 | NOT VERIFIED | 因 asar 打包未完成；代码使用 `path.join(__dirname,'db-worker.cjs')`，开发模式已验证。 |

**FAIL 项**：无（本次所有执行测试均 PASS；上表为 NOT VERIFIED / 范围外，非 FAIL）。

## 11. 停止条件

- 保持独立开发分支，未合并 main；未修改 V1.1.3 冻结架构/ADR；未关闭 D/U/R 事项。
- 未启动 PHASE-2；未开发画布/Provider/API/MCP/Agent/业务模块；未接入真实服务。
- 提交完整证据，等待 ChatGPT 项目负责人最终审核。

---

**最终状态：PHASE-1 开发完成，等待审核。未经审核不启动 PHASE-2。**
