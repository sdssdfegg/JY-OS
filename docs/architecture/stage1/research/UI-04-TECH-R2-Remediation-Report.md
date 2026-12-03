# UI-04-TECH-R2：Run #31 失败修复与完整证据闭环 — 实施报告

- 工作包：UI-04-TECH-R2（UI-04-TECH-R1 的定向修复）
- 目标分支：`spike/ui-04-tech-canvas-engine-validation`（沿用，未新建）
- 基线代码 HEAD：`936db4978f37849d0c0780cbe16def13ac655677`
- 基线文档 HEAD：`569aa62fe2d3a7cec90b75693dc0afde2a49b515`
- 性质：技术验证原型修复；**不是**正式 Canvas 开发，不进入 UI-04-DOMAIN

## 1. 基线核查（执行前实测）

`git fetch origin` 后确认目标分支与两个指定 commit 均存在；切换后 HEAD=`936db49`、工作区 clean、与 `origin/spike/...` 一致；与 main 差异 84 文件。未假设旧 HEAD。

## 2. P0-1 根因与修复

**症状**：Run #31 中 7 个组合出现 `Independent sample N has no frame or interaction observations`（XYFlow/free/1000、relationship/1000、media-dense/1000、mixed/1000；Pixi/free/100；Hybrid/free/1000、relationship/1000）。

**根因（测试采集机制缺陷，非性能不达标）**：
- `collectIndependentPerfSample` 用 `captured.samples.X.slice(before.X.length)` 做差分；
- 而 `useFrameMetrics` 的帧/交互缓冲有上限（原 frames 2400、interactions 500），达到后 `shift()`，数组长度停止增长；
- 1000 节点 30 次 × 1050ms 采样会累积接近/超过缓冲上限，`captured.length === before.length`，`slice` 返回空 → 误报"无观测"。
- 这是**缓冲环形化与按长度差分的冲突**，不是渲染性能问题。

**修复**：
1. `src/domain/store.ts`：`useFrameMetrics` 增加单调递增 `frameSequence` / `interactionSequence`；`getSamples()` 返回这两个序号；缓冲上限提高到 6000/5000 以覆盖完整 30 样本窗口。
2. `e2e/canvas.spec.ts`：采样窗口用**序号差值**读取观测（`slice(-delta)`），而非数组长度；在点击后用 `expect.poll` 等待真实交互观测落入本窗口（事件驱动，非固定等待）；保留原有严格断言，并增强为校验观测数量与序号一致。
3. 没有删除任何失败断言、没有补造/复制样本、没有降低采样要求。

**验证**：全量 36 组合 × 30 次独立采样均通过；原 Run #31 的 7 个失败组合全部 PASS。

## 3. P0-2 根因与修复

**症状**：Run #31 中 `A/B/C JSON import and explicit snapshot restore preserve document integrity` 失败。

**根因（两条）**：
1. `replace()` 只更新内存，快照写入依赖 300ms debounce；导入/恢复/文档切换后快照滞后于领域数据，存在竞态。
2. `reload-fixture` 会把新 fixture 通过 debounce 覆盖写到与用户文档**相同 id** 的快照键，导致显式 `restore-snapshot` 读回的是新 fixture 而非导入文档。
3. 测试自身在 A/B/C 三路线间共享 page，localStorage 与未完成的自动保存 timer 跨路线泄漏；corrupted-snapshot 探针写坏快照后污染后续文档切换断言。

**修复**：
1. `src/domain/store.ts`：`replace(next, persist = true)` 在导入/恢复/文档切换时**同步持久化**完整 CanvasDocument（含 schemaVersion/nodes/edges/viewport/seed），快照不再滞后；`persist=false` 时用 `skipAutoSaveFor` 精确跳过**该文档实例**的一次自动保存，保留用户快照供显式恢复。
2. `src/App.tsx`：`reloadFixture()` 调用 `replace(fixture, false)`，不再覆盖已保存快照。
3. `e2e/canvas.spec.ts`：每个引擎路线使用**独立 browser context**，彻底隔离 localStorage 与 timer；corrupted-snapshot 探针在验证拒绝后恢复原始快照，避免污染后续文档切换断言。
4. 未增加任意固定等待掩盖异步问题；验证的是恢复前后完整领域数据一致（JSON 字符串全等、节点/边/视口一致）。

**验证**：该测试连续 5 次稳定 PASS，覆盖 A/B/C 三路线；corrupted snapshot 被正确拒绝且不改变当前文档；不同文档 ID 切换无数据污染。

## 4. 严格保留的验收标准

3 引擎 × 4 场景 × 3 档位 = 36 组合；每组合 30 次独立采样；共 1080 条原始 JSON；每条含 sampleRunId/repetition/engine/scene/nodeCount/seed/fixtureHash/startedAt/endedAt/帧观测/交互观测/P50/P95/长帧统计。未混用 Run #29/#30/#31 数据。

## 5. 修改边界

仅 `prototypes/canvas-engine-spike/**`（源码、e2e、独立核算脚本、原始样本证据）与授权的报告/Handoff。未改 `apps/desktop/**`、根依赖/锁文件、正式架构、UI-01/02/03、冻结原型、main；未创建正式 Canvas Store/IPC/DB/Provider；未接入真实模型 API；未新增工作包。

## 6. 完整验证结果（本机实测，最终修复 HEAD 22b0dfd）

| 步骤 | 结果 |
|---|---|
| Frozen lockfile install | PASS（exit 0） |
| Typecheck | PASS（exit 0） |
| Lint | PASS（0 warning / 0 error） |
| Vitest | PASS（7 tests） |
| Vite build | PASS |
| Playwright 全量（38 tests = 36 性能组合 + 2 交互） | PASS（38/38，35.3 分钟） |
| 36 组合 × 30 次独立采样 | PASS（1080 条原始 JSON） |
| 独立核算脚本 `verify-samples.mjs` | PASS（36 组合 / 1080 样本 / 0 错误） |
| JSON 导入与快照恢复 | PASS（连续 5 次稳定，A/B/C 三路线） |
| 中文 Windows 一键入口（失败反馈自测） | PASS（exit 42、反馈文件标记与字段完整） |

## 7. GitHub Actions Windows 运行结果（Run #33）

- Run #33：https://github.com/sdssdfegg/JY-OS/actions/runs/47141181239 ，head_sha=`22b0dfd`（最终修复 HEAD）。
- **结论：cancelled**（非代码失败）。
- Step 1–12 全部 `success`：Checkout、pnpm/Node、Frozen install、Playwright install、Typecheck、Lint、Vitest、Build、**Playwright 全量交互与性能测试（云端 Windows 38/38 PASS）**。
- Step 13「中文一键入口」被取消：workflow 设置 `timeout-minutes: 90`，本次运行 90.4 分钟触发 GitHub 强制取消；一键入口内部会再跑一次完整 e2e（约 35 分钟），与 step 12 的独立全量叠加后超过 90 分钟。
- Step 14 失败反馈自测被跳过；Step 15 汇总因取消而 failure；Step 16 证据上传 success。
- **这是 Workflow 自身的时间预算缺陷**（双重全量 e2e + 90 分钟上限），不是产品/原型代码或测试失败。按任务书修改边界，修 Workflow 需负责人授权；此处仅报告，不擅自修改。

## 8. 状态

核心修复与完整本机证据已取得；云端 Windows 完整 Actions 因 Workflow 超时被取消（step 12 关键测试已 PASS）。**未宣布 PASS**，等待负责人对 Workflow 时间预算缺陷的裁决与独立审查。
