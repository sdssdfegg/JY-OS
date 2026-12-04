# UI-04-TECH-R2 Handoff

- 仓库：`sdssdfegg/JY-OS`
- 工作包：UI-04-TECH-R2（Run #31 定向修复）
- 目标分支：`spike/ui-04-tech-canvas-engine-validation`（沿用，未新建）
- 基线：代码 `936db4978f37849d0c0780cbe16def13ac655677`，文档 `569aa62fe2d3a7cec90b75693dc0afde2a49b515`
- 最终修复 HEAD：`f32a91c2160e8d10c7ea29383f69c7c324d31a91`
- 日期：2026-12-04
- **状态：UI-04-TECH-R2：完成待验收。全部修复与完整证据已取得（本机 + 云端 Windows Actions success），等待负责人独立审查。**

## 1. 修复内容

- P0-1（性能独立采样）：`useFrameMetrics` 增加单调序号 `frameSequence`/`interactionSequence`，采样窗口用序号差分而非数组长度差分（原缓冲 shift 导致 `slice` 返回空）；缓冲上限提高；交互观测用 `expect.poll` 事件驱动等待；保留全部原始样本与严格断言。
- P0-2（JSON 导入/快照恢复）：`replace(next, persist=true)` 同步持久化完整 CanvasDocument；fixture reload 用 `persist=false` + 精确实例跳过自动保存，保留用户快照；A/B/C 测试改用独立 browser context 隔离状态；corrupted snapshot 探针后恢复原快照避免污染后续断言。

详见 `docs/architecture/stage1/research/UI-04-TECH-R2-Remediation-Report.md`。

## 2. 修改文件

- `prototypes/canvas-engine-spike/src/domain/store.ts`
- `prototypes/canvas-engine-spike/src/App.tsx`
- `prototypes/canvas-engine-spike/e2e/canvas.spec.ts`
- `prototypes/canvas-engine-spike/scripts/verify-samples.mjs`（新增独立核算脚本）
- `prototypes/canvas-engine-spike/artifacts/performance-samples/*.json`（36 个文件 / 1080 条原始样本）
- 本报告与 R2 实施报告（授权文档）

未改 `apps/desktop/**`、根依赖/锁文件、正式架构、UI-01/02/03、主分支；未接入真实 API/MCP/Provider；未进入 UI-04-DOMAIN。

## 3. 验证结果（本机实测）

| 命令 | 结果 |
|---|---|
| `pnpm install --frozen-lockfile` | exit 0 |
| `pnpm typecheck` | exit 0 |
| `pnpm lint` | exit 0（0 warning / 0 error） |
| `pnpm test`（Vitest） | exit 0（7 tests） |
| `pnpm build` | exit 0 |
| `pnpm exec playwright test` | **38/38 PASS**（36 性能组合 + 2 交互，35.3 分钟） |
| `node scripts/verify-samples.mjs` | **PASS**：36 组合 / 1080 样本 / 0 错误 |
| JSON 导入恢复专项 | 连续 5 次稳定 PASS（A/B/C） |
| 中文 BAT 失败反馈自测 | exit 42，反馈文件标记/字段完整 |

严格标准未降低：3 引擎 × 4 场景 × 3 档位 = 36 组合 × 30 次 = 1080 条原始 JSON；每条含 sampleRunId/repetition/engine/scene/nodeCount/seed/fixtureHash/startedAt/endedAt/帧观测/交互观测/P50/P95/长帧统计。未混用 Run #29/#30/#31 数据。

## 4. GitHub Actions（最终 Run #36）

- 链接：https://github.com/sdssdfegg/JY-OS/actions/runs/47242610842
- head_sha = `f32a91c`（本 Handoff 最终 HEAD）
- **结论：`success`**，运行 55.5 分钟；job 与 run 结论均为 success。
- 全部步骤 success：固定 pnpm/Node、Frozen install、Playwright install、Typecheck、Lint、Vitest、Vite Build、**Playwright 全量 38 测试（云端 Windows PASS）**、中文一键入口（CI 模式）、失败反馈自测、汇总、Artifact 上传。

### Workflow 缺陷修复（已获授权继续完成）

- Run #33/#34（head `22b0dfd`/`9f19a88`）因原 90 分钟预算 + 一键 BAT 重复完整 e2e 被取消；Run #35（head `a7d3d79`）超时提至 180 分钟后仍在重复 e2e 中失败，证明单纯加时无效。
- 根因：完整 Playwright 套件被运行两次。修正为**一键 BAT 的 CI 模式**：`--skip-e2e` / `UI04_SKIP_E2E=1` 跳过重复 e2e（typecheck/lint/unit/build 与失败反馈照常），workflow step 13 传该参数、超时设 120 分钟。**验收标准未降低**：step 12 仍独立完整运行云端 Windows 38 测试；双击入口的完整行为不变。
- 相关提交：`a7d3d79`（超时预算）、`f32a91c`（CI 跳过重复 e2e + 120 分钟预算）。

## 5. Git

- 修复提交：`22b0dfd`（代码 + 1080 样本证据）、`9f19a88`（报告/Handoff/核算证据）、`a7d3d79`（workflow 超时预算）、`f32a91c`（CI 跳过重复 e2e + 120 分钟预算）。
- 最终 HEAD：`f32a91c2160e8d10c7ea29383f69c7c324d31a91`，已推送 `origin/spike/ui-04-tech-canvas-engine-validation`。
- 未合并 main（保持 `44127a3`）、未新建分支、工作区 clean。

## 6. 未完成事项 / 风险

1. 负责人 R1 参考机实机性能体验仍待补（与 R1 一致，非 R2 阻断项）。
2. 本次文档提交会再触发一次 Actions；其结果不影响已完成并 success 的 Run #36 证据。

## 7. 停止声明

**UI-04-TECH-R2：完成待验收。** 本工作包只完成 R2 定向修复与证据闭环。到此停止，不进入 UI-04-DOMAIN、不接入 apps/desktop、不冻结引擎、不合并 main、不授权其他工作包。等待 ChatGPT 负责人独立审查。
