# JY-OS · STAGE1 · PHASE-1-R2 最终定向修复交付报告

> **审核补正（本次提交）**：负责人审核确认 R2-1、R2-3 通过；R2-2 唯一问题是测试顺序——原测试先写 marker 再 `backup()`，而 `backup()` 内部执行 `wal_checkpoint(TRUNCATE)`，导致进入 `restore()` 时 WAL 已 checkpoint，无法证明未 checkpoint WAL 下的回滚安全。本次**仅调整测试顺序**（先建旧备份 → 再写 marker → 不 checkpoint/close → 确认 WAL 非空 → 注入恢复失败 → 验证回滚），**未修改任何生产源码**，未新增功能/审计/R3。修正后 R2 测试 **25 PASS / 0 FAIL**（新增 2 项 WAL 顺序证明）。

- 分支：`feat/phase-1-persistence-foundation`
- 修复基线：`918f4903d35eace25a63b12e1e65c646c16b8112`（本地/远端 HEAD 一致，工作区干净）
- 日期：2026-12-05
- 性质：最终定向修复（R2-1～R2-3）；不重写架构、不改 V1.1.3/ADR、不开 PHASE-2

---

## 0. 结论摘要

| 修复项 | 结论 | 关键证据 |
|---|---|---|
| R2-1 孤儿文件真正恢复 | **PASS** | 真实删除（非仅清记录）；失败保留、成功才清；重新引用不删；孤儿写入失败事务回滚 |
| R2-2 WAL 安全恢复回滚 | **PASS** | staging 用 SQLite backup API（含 WAL 已提交数据）；注入恢复失败后最新数据仍在、integrity ok |
| R2-3 关联更新保护 | **PASS** | request_attempt_results UPDATE 触发器 + 父 taskId 更新守卫；合法更新仍可用 |

结果：**R2 故障注入 25 PASS（审核补正后） / 原 R1 44 PASS / 集成 41 PASS / Electron worker 6 PASS / CDP 端到端 16 PASS = 132 PASS / 0 FAIL**。Typecheck 0、Lint 0。

## 1. 修复文件清单

**源码**：
- `apps/desktop/src/main/data/asset-store.ts`：R2-1 事务性删除 intent + 真正恢复逻辑
- `apps/desktop/src/main/data/database.ts`：R2-2 SQLite backup 生成 staging + 回滚 + staging 追踪
- `apps/desktop/src/main/data/schema.ts`：SCHEMA_VERSION 3 + v3 迁移（restore_staging 表 + 3 个 UPDATE 守卫触发器）

**测试**：
- 新增 `apps/desktop/tests/phase1-r2.test.mjs`（23 项故障注入）
- 更新原有测试 schema 版本断言 v2→v3（phase1-integration / phase1-r1 / electron-main / cdp-e2e）

## 2. 关键实现说明

**R2-1 事务性孤儿恢复**：
- `deleteAsset()` 把"孤儿 intent 记录写入"与"DB 记录删除"放入**同一事务**：若 intent 写入失败，整个事务回滚，DB 记录与磁盘文件都保留——**不依赖一次性 best-effort INSERT 作为唯一补偿**。事务提交后才尝试物理删除；成功清 intent，失败保留 intent 供下次恢复。
- `recoverOrphans()` 对每条记录：① 检查 `assets.fileRef` 是否重新引用 → 是则清记录、**保留文件**；② 路径安全校验（resolve）→ 不安全则保留记录；③ 文件不存在 → 清记录；④ 文件存在 → **实际 `unlinkSync`**，成功才清记录，失败保留。返回 `{recovered, reReferenced, failed, remaining}`。

**R2-2 WAL 安全回滚**：
- `restore()` 在保存回滚副本时**不再复制主库文件**（DB 仍打开、WAL 未 checkpoint 会丢数据），改用 `await this.db.backup(staging)`——SQLite 在线备份 API 生成包含已提交 WAL 页的一致性快照；随后对 staging 做 integrity_check。
- 恢复失败时从 staging 回滚、重新打开、校验 integrity 与 schema version；**清理 staging 失败或回滚失败**时写入 `restore_staging` 表留下可追踪状态（不静默丢弃唯一回滚副本）。

**R2-3 关联更新保护**：
- 审计发现实际漏洞：`trg_rar_same_task_relation` 仅覆盖 INSERT，UPDATE 可绕过。v3 新增 `trg_rar_same_task_relation_update`（BEFORE UPDATE OF attemptId/resultId/relation，校验同 Task + relation 合法枚举）。
- 检查父记录更新路径：`request_attempts.taskId` / `result_assets.taskId` 更新会使已有关联跨 Task → 新增 `trg_attempt_task_update_guard` / `trg_result_task_update_guard` 拒绝此类更新。未新增冻结架构未定义的状态或业务规则；`partial_succeeded` 未决迁移未改变。

## 3. 故障注入测试原始日志与场景

日志：`tests/phase1-r2-fault-injection.log`

| 场景 | 注入方式 | 结果 |
|---|---|---|
| 孤儿文件第一次删除失败 | 把孤儿文件路径变成目录（Windows unlink 失败） | PASS：记录保留、文件仍在 |
| 第二次恢复成功 | 目录换回真实文件后再 recover | PASS：文件实际消失、记录清空 |
| 重新引用不删 | 新建 asset 复用同一 fileRef | PASS：记录清除、文件保留 |
| 孤儿记录写入失败补偿 | `DROP TABLE orphan_files` 后 deleteAsset | PASS：事务回滚，DB 记录+文件完好 |
| 不安全孤儿路径 | 记录 `../evil.bin` | PASS：保留记录、不越界删除 |
| 关联 UPDATE 非法 | UPDATE relation='bogus' / 跨 Task resultId / attemptId | PASS：DB 触发器拒绝 |
| 父 taskId 更新破坏关联 | UPDATE request_attempts/result_assets 的 taskId | PASS：DB 触发器拒绝 |
| 合法 UPDATE | generated→retry_result（同 Task） | PASS：正常通过 |
| WAL 未 checkpoint + 恢复失败 | 写入 committed 数据后不 checkpoint；注入 getVersion 抛错 | PASS：回滚后最新数据仍在、integrity ok |
| staging 追踪表 | 检查 restore_staging 存在 | PASS |

## 4. WAL 回滚前后数据对比（审核补正后顺序）

- **顺序已修正**：先创建旧备份 `svc.backup('r2wal')`（其内部 `wal_checkpoint(TRUNCATE)` 使 WAL 归零，备份不含 marker）→ 再写入 marker task（`{committed:'in-wal'}`，数据只在 WAL）→ **不 checkpoint、不 close** → 确认 `jyos.sqlite-wal` 存在且由 0 字节增长为非空 → 注入 `getVersion` 抛错使 restore 在 post-swap 阶段失败 → 验证回滚。
- 注入恢复失败（post-swap 校验阶段抛错）→ 自动回滚。
- 回滚后：
  - `integrity_check = ok`
  - `listTasks()` 中 **marker task 仍存在**（WAL 中已提交数据未丢失）
  - `schema_version = 3`
  - 结论：**WAL 已提交数据 100% 保留，无数据丢失**。

## 5. 孤儿文件真实删除证据

- 注入前：孤儿文件存在于 `assets/` 目录（`fs.existsSync`=true）。
- 第一次恢复：路径改为目录 → 删除失败 → `failed=1, remaining=1`，文件仍在。
- 第二次恢复：换回文件 → `recovered=1, remaining=0`，**`fs.existsSync(orphanPath)`=false**（磁盘上真实消失）。
- 重新引用场景：记录清除但文件 `existsSync`=true（未被误删）。

## 6. 原有测试回归结果

| 测试 | 结果 |
|---|---|
| R2 故障注入（新增，审核补正后） | 25 PASS / 0 FAIL |
| R1 定向（原有） | 44 PASS / 0 FAIL |
| PHASE-1 集成（原有） | 41 PASS / 0 FAIL |
| Electron 主进程+生产 worker（原有） | 6 PASS / 0 FAIL |
| Windows CDP 端到端（原有） | 16 PASS / 0 FAIL |
| Typecheck / Lint | 0 error / 0 warning |

无原有测试被删除或降低标准（仅 schema 版本断言随迁移 v2→v3 更新）。

## 7. PASS / FAIL / NOT VERIFIED

- **PASS**：R2-1、R2-2、R2-3 全部实现与故障注入测试；原有全部测试回归。
- **FAIL**：无。
- **NOT VERIFIED**：正式 asar 包内运行（延续 PHASE-1 的 Electron zip 网络下载问题，D7/U8 保持原状态，本任务明确不处理安装包问题）。

## 8. 停止

未修改 V1.1.3 架构/ADR、未改 main、未重写数据库架构、未新增 Provider/API/画布/前端、未关闭 D/U/R、未改变 `partial_succeeded` 未决迁移、未启动 PHASE-2。提交独立 R2 Commit，等待 ChatGPT 项目负责人最终审核。

---

**最终状态：PHASE-1-R2 修复完成，等待审核。**
