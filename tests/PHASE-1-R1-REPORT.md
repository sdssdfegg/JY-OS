# JY-OS · STAGE1 · PHASE-1-R1 定向修复交付报告

- 分支：`feat/phase-1-persistence-foundation`（原目标分支，未新建分支）
- 修复基线：`aa40eba3b05ed40ce3ed75959ee7e5f25c0a1c55`（远端/本地 HEAD 一致，工作区干净）
- 日期：2026-12-05
- 性质：READ-ONLY 审核后的定向修复（R1-1～R1-4），不重写 PHASE-1、不改 V1.1.3 冻结架构/ADR

---

## 0. 结论摘要

| 修复项 | 结论 | 关键证据 |
|---|---|---|
| R1-1 逐方法 Zod 参数校验 | **PASS** | 23 个白名单方法均有精确 args tuple schema；数字 ID/缺字段/非法状态/非法 relation 全部在真实 IPC 被拒 |
| R1-2 资产文件与 DB 删除闭环 | **PASS** | Worker 内部查真实引用计数；有引用不删；DB+文件一致性；中断/不存在/DB异常有追踪与恢复 |
| R1-3 六实体关联一致性 | **PASS** | DB 层 4 个触发器强制跨表不变量；跨 Task/不一致/非法 relation 全部被 DB 拒绝 |
| R1-4 Worker 备份恢复闭环 | **PASS** | 仅备份名跨边界；路径校验；完整性预检；失败回滚不覆盖有效库；恢复后 v2+integrity |

全部执行测试：**R1 定向 44 PASS / 原集成 41 PASS / Electron worker 6 PASS / CDP 端到端 16 PASS / 0 FAIL**。Typecheck 0、Lint 0。

## 1. 修复文件清单

**修改（源码）**：
- `apps/desktop/src/main/ipc/contracts.ts`：逐方法精确 Zod schema（R1-1）、assetDelete/backup/restore 契约（R1-2/R1-4）
- `apps/desktop/src/main/ipc/handlers.ts`：改用 `parseRepoArgs`；新增 3 个受控 handler（R1-1/2/4）
- `apps/desktop/src/main/worker/db-worker.ts`：新增 assetDelete/recoverOrphans/backup(name-only)/restore ops
- `apps/desktop/src/main/data/database.ts`：backup 返回 name；restore 严格路径校验 + 完整性预检 + 失败回滚
- `apps/desktop/src/main/data/asset-store.ts`：`deleteAsset()` 内部闭环 + `recoverOrphans()`（R1-2）
- `apps/desktop/src/main/data/schema.ts`：SCHEMA_VERSION 2 + v2 迁移（4 触发器 + orphan_files 表）（R1-3/R1-2）
- `apps/desktop/src/shared/contracts.ts`、`apps/desktop/src/preload/preload.ts`：固定通道与方法扩展（R1-2/R1-4）

**新增（测试）**：`apps/desktop/tests/phase1-r1.test.mjs`（44 项定向负向测试）
**更新（测试预期）**：原 phase1-integration / electron-main / cdp-e2e 测试断言 schema v1→v2、backup API name-only。

## 2. 关键实现说明

- **R1-1**：`REPO_ARGS_SCHEMAS` 为 23 个方法逐一定义 `z.tuple([...])`（严格长度、ID 正则、状态/relation 枚举、字段范围、嵌套 object strict）；`parseRepoArgs(method,args)` 精确解析。移除"所有业务方法共用一个 z.unknown() 数组"的校验方式；固定通道/白名单/strict 保留；无任意 SQL/通用 IPC。`JsonObj` 的 value 用 `z.unknown()` 仅表示快照内容未知，不构成"参数整体 unknown"。
- **R1-2**：`AssetStore.deleteAsset(assetId)` 在 Worker 内部：查 DB 真实 refCount（**不接收 Renderer 计数**）→ 检查 result_assets 引用 → 事务内删 DB 记录 → 删磁盘文件；文件删除失败写入 `orphan_files` 表追踪，不留不可追踪孤立文件；DB 异常时文件不动、返回 `db_error`。`recoverOrphans()` 可重试恢复。Renderer 只能传 assetId。
- **R1-3**：v2 迁移用 SQLite 触发器落实（DB 层，非仅前端）：① ResultAsset 与 ChainNode 必须同 Task；② RequestAttempt.modelId/channelId 必须匹配其 ChannelSelection；③ RequestAttemptResult 的 Attempt 与 Result 必须同 Task；④ relation ∈ {generated,retry_target,retry_result}。未增加冻结架构未定义的状态或业务规则；`partial_succeeded` 未决迁移未改变。
- **R1-4**：`backup()` 先 `wal_checkpoint(TRUNCATE)`，返回 `backupName`（无路径）；`restore(backupName)` 严格正则 + `..` 拒绝 + 目录前缀校验，预检备份 integrity/schema_version，把当前库暂存 staging 后才替换，恢复后校验 version + integrity，任何失败回滚到原库并重新打开；不向 Renderer 暴露文件路径。

## 3. 新增测试清单（负向为主）

`phase1-r1.test.mjs` 44 项，覆盖任务书点名场景：
- getTask 传数字、非法 ID、多余参数；createTask 缺 type/空 type/快照非对象；updateTaskStatus 非法状态/缺参数；linkAttemptResult 非法 relation；createAsset 非法 kind；listTasks 必须零参数
- 跨 Task ResultAsset(ChainNode 来自别的 Task)；RequestAttempt model/channel 与 ChannelSelection 不一致；跨 Task Attempt/Result 关联；非法 relation（DB 触发器层）
- 真实文件写入/引用计数拒绝删除/无引用删除后 DB 与文件一致；ResultAsset 引用资产不可删；孤立文件追踪与恢复
- backup 只返回名称；restore 路径穿越/不存在/损坏备份被拒；成功恢复后数据与 integrity；损坏备份恢复失败且有效库未被覆盖（回滚）

## 4. 完整测试结果

| 测试 | 结果 | 证据 |
|---|---|---|
| R1 定向负向测试 | **44 PASS / 0 FAIL** | `tests/phase1-r1-integration.log` |
| 原 PHASE-1 集成测试（v2） | **41 PASS / 0 FAIL** | `apps/desktop/tests/phase1-integration.log` |
| Electron 主进程 + 生产 worker | **6 PASS / 0 FAIL** | `tests/phase1-electron-main-result.json` |
| Windows CDP 端到端（含 R1 场景） | **16 PASS / 0 FAIL** | `tests/phase1-cdp-e2e-r1.log` |
| Typecheck / Lint | **0 error / 0 warning** | `pnpm typecheck` / `pnpm lint` |

## 5. 失败与异常恢复证据

- **损坏备份恢复**：写入非 SQLite 文件 `jyos-corrupt-r1.sqlite` → `restore` 抛错（FAIL as expected）→ 原库 integrity=ok、tasks 数量不变（回滚成功）。见 `phase1-r1.test.mjs` R1-4 段。
- **有引用资产删除**：refCount=1 → `deleted:false, reason:referenced`，文件仍在磁盘。
- **路径穿越**：`restore('../jyos.sqlite')` 被拒；CDP 真实 IPC 同样被拒。
- **跨 Task 关联 / 非法值**：全部由 DB 触发器 `RAISE(ABORT)` 拒绝（非仅前端校验）。

## 6. PASS / FAIL / NOT VERIFIED

- **PASS**：R1-1、R1-2、R1-3、R1-4 全部实现与测试。
- **FAIL**：无执行失败（负向测试中的"拒绝"为预期行为，非 FAIL）。
- **NOT VERIFIED**：正式安装包（asar）内 worker 与触发器的运行——与 PHASE-1 一致，因 Electron zip 网络下载失败未打包；开发/真机启动模式已完整验证。D7/U8 保持原状态。

## 7. 停止

未修改 V1.1.3 架构/ADR、未改 main、未关闭任何 D/U/R、未改变 `partial_succeeded` 未决状态、未启动 PHASE-2、未增加模型渠道/Provider/API/画布/前端功能。提交独立 R1 修复 Commit，等待 ChatGPT 项目负责人审核。

---

**最终状态：PHASE-1-R1 修复完成，等待审核。**
