# JY-OS 架构设计 V1.1.1 修订对照与最终关系图

- 任务：STAGE1-ARCHITECTURE-DESIGN-V1.1.1（数据关系与状态机一致性修订）
- 修订基础：V1.1 `f742cd51bd758b691f1cd485815fa4db770f1aa4`（**不覆盖**）；V1 `0a24bb4`（保留）
- 分支：`docs/stage1-architecture-design-v1.1.1`
- 日期：2026-12-04
- 性质：DESIGN ONLY

---

## 一、修订对照（P0 四项 + P1 两项）

| 编号 | 审核问题 | 修订位置 | 修订内容 | 未解决 |
|---|---|---|---|---|
| **P0-1** | Task/ChainNode/ResultAsset 关系冲突（"每成功结果各自建 ChainNode" vs "一 ChainNode 多结果"） | Data-Task §5/§5A/§6A、Creative-Continuity §1A/§4A、Canvas §4、ADR-V1.1.1-001、本文件 §二 | 统一 `Task 1—1 ChainNode`、`ChainNode 1—N ResultAsset`、`ResultAsset 1—1 Asset`；废弃"每成功结果各自建 ChainNode"；从单个结果继续创作 = 新建另一 Task+ChainNode（parent 指向原 ChainNode）形成分支；失败/取消留审计不生成成功分支 | 无（一致性修正） |
| **P0-2** | Model 与 Channel 关系不统一 | Data-Task §5、Model-Channel §1/§2、ADR-V1.1.1-002、本文件 §二 | 统一 `Model N—N Channel`（ModelChannelAvailability 维护）；ChannelSelection 固化具体任务 modelId+channelId；ChannelPricing 以 (modelId, channelId) 联合键；V1.1"一模型 N 渠道"扩展为 N—N | 价格数据来源仍 [待核实]（U10） |
| **P0-3** | CanvasNode 与素材关系不一致 | Data-Task §5/§5A、Canvas §5、ADR-V1.1.1-003、本文件 §二 | Asset=素材实体；ResultAsset=生成结果记录；CanvasNode 以 Asset ID 引用，可额外保留 resultAssetId 追溯；删 CanvasNode 不删 Asset；删 ResultAsset 不删仍被引用的 Asset 文件（引用计数） | 无（一致性修正） |
| **P0-4** | 缺独立 RequestAttempt，状态混淆 | Data-Task §6B/§6C、Security-Cost §9A、ADR-V1.1.1-004、本文件 §三 | 新增 RequestAttempt 实体（全字段）；Task/ResultAsset/RequestAttempt 三层状态分离；重试追溯原请求；部分成功重试在原 Task 下新建 Attempt（理由见 §三）；成功结果不重生成；费用未知不重发；取消保留已成功结果 | 幂等/查询能力仍 [待核实]（U11） |
| **P1-1** | D1/D8 决策状态 | Open-Issues §1 表 D1、D8 | D1 更新为**已由负责人确认**（双轨基线 feat@1345d00 / main@44127a3）；D8 更新为**已由负责人确认**（推理/创作模型分离、分别选择授权计费）；其他未决项保持原状态 | 无 |
| **P1-2** | 总览、ADR、各专题一致性 | 全部专题文档版本头 + Overview §3B + ADR V1.1.1 章节 | 所有专题文档标注 V1.1.1；Overview/ADR/Open-Issues/各专题数据关系统一引用 Data-Task §5/§5A 为唯一权威 | 见第四节 |

---

## 二、最终关系图（Task / RequestAttempt / ResultAsset / Asset / ChainNode / CanvasNode）

```
                       ┌──────────────┐
                       │   Project    │
                       └──────┬───────┘
                              │ 1—N
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
      ┌───────────────┐ ┌──────────┐  ┌──────────────┐
      │CanvasDocument │ │  Asset   │  │CreationChain │
      └───────┬───────┘ └────▲─────┘  └──────┬───────┘
              │ 1—N          │ 1—N 引用       │ 1—N
              ▼              │                ▼
      ┌───────────────┐      │         ┌──────────────┐
      │  CanvasNode   │──────┘         │  ChainNode   │
      │ assetId(必)    │               │ taskId       │
      │ resultAssetId? │──────┐        └──────┬───────┘
      └───────────────┘      │               │ 1—1
                             │               ▼
                             │        ┌──────────────┐
                             │        │    Task      │
                             │        └──┬────────┬──┘
                             │           │ 1—N    │ 1—N
                             │           ▼        ▼
                             │   ┌──────────────┐ ┌──────────────┐
                             │   │ ResultAsset  │ │RequestAttempt│
                             │   │ resultId     │ │ attemptId    │
                             │   │ assetId      │ │ requestStage │
                             │   │ status       │ │ idempotency? │
                             │   └──────┬───────┘ │ costStatus   │
                             │          │ 1—1     └──────┬───────┘
                             └──────────┼────────────────┘
                                        ▼ 1—1
                                   ┌──────────┐
                                   │  Asset   │（素材实体）
                                   └──────────┘

关系摘要（唯一权威：Data-Task §5）：
- Task 1—1 ChainNode；ChainNode 1—N ResultAsset；Task 1—N ResultAsset
- ResultAsset 1—1 Asset；CanvasNode 1—1 Asset(assetId) + 0—1 resultAssetId(追溯)
- Task 1—N RequestAttempt；ResultAsset 1—N RequestAttempt（重试可追溯）
- ChainNode N—N ChainNode（parent 血缘，分支）；Model N—N Channel（Availability）
- Task 1—1 ChannelSelection；ChannelPricing(modelId,channelId) 联合键
```

**从单个结果继续创作（分支示例）**：结果 R1 属于 Task1/ChainNode1（同批有 R1、R2、R3）→ 用户选 R1 继续创作 → 新建 Task2 + ChainNode2，ChainNode2.parent = ChainNode1，Task2 产出 R4。R2、R3 仍归属 ChainNode1，兄弟关系不变。

---

## 三、Task / ResultAsset / RequestAttempt 三层状态关系图

```
┌──────────────────────────────────────────────────────────────┐
│ Task 状态（整体创作任务）                                       │
│ queued → running → succeeded / partial_succeeded / failed     │
│       → cancelled / unknown → reconcile_required               │
│ 规则：整体状态由各 ResultAsset 状态聚合；取消时已成功结果保留     │
└────────────────────────┬─────────────────────────────────────┘
                         │ 1—N
┌────────────────────────▼─────────────────────────────────────┐
│ ResultAsset 状态（单个结果）                                    │
│ pending → succeeded / failed / cancelled                       │
│ 规则：每个结果独立；成功结果可继续创作/释放；失败结果可重试       │
└────────────────────────┬─────────────────────────────────────┘
                         │ 1—N（重试追溯）
┌────────────────────────▼─────────────────────────────────────┐
│ RequestAttempt 状态（一次实际请求生命周期）                      │
│ requestStage: submitted → submitting → accepted → result_returned│
│                              └→ timeout → status_query          │
│ costStatus: unknown | not_charged | charged | refunded [待核实]  │
│ 规则：失败重试新建 Attempt（不覆盖）；成功结果不重新生成           │
└──────────────────────────────────────────────────────────────┘
```

**部分成功任务重试的明确决策（P0-4 第 7 条）**：采用**在原 Task 下新建 RequestAttempt**，不创建新 Task。理由：① 创作步骤语义未变（同一 ChainNode），保持 Task/ChainNode 1:1 与创作链血缘稳定；② 已成功结果属于原 Task 且不重新生成；③ 新 Attempt 针对 failed/cancelled 的 ResultAsset，记录新请求（幂等 key/阶段/费用）并可追溯原请求；④ 若需换渠道，新 Attempt 用新 ChannelSelection（用户授权）但仍挂原 Task；⑤ 仅当用户明确要"改变创作意图重新发起"（改参数/模型/渠道意图）才新建 Task + ChainNode。

**费用安全（P0-4 第 6 条）**：任何 costStatus=unknown 或 requestStage=accepted/timeout 的 Attempt，**禁止盲目重发**；先经 Provider `getTaskStatus` 对账；无查询能力提示用户确认。幂等 key 仅在服务商支持时使用（[待核实]）。

**取消保留（P0-4 第 8 条）**：Task 取消仅停止未完成的 RequestAttempt 与 pending 结果；已 succeeded 的 ResultAsset 及其 Asset 必须保留，不得丢失。

---

## 四、修订文件清单（V1.1.1 相对 V1.1）

| # | 文件 | 修订摘要 |
|---|---|---|
| 1 | `JY-OS-Data-Task-Architecture-V1.md` | V1.1.1；§5 统一关系 + §5A 删除规则；§6A 创作链关系统一；§6C RequestAttempt 三层状态（P0-1~P0-4 核心） |
| 2 | `JY-OS-Creative-Continuity-V1.md` | V1.1.1；ChainNode 加 taskId、§4A 统一 1:1:N + 分支在 ChainNode 层 |
| 3 | `JY-OS-Canvas-Architecture-V1.md` | V1.1.1；§5 CanvasNode 以 Asset ID 引用 + resultAssetId 追溯（P0-3） |
| 4 | `JY-OS-Model-Channel-Architecture-V1.md` | V1.1.1；§1/§2 统一 Model N—N Channel + ChannelPricing 联合键（P0-2） |
| 5 | `JY-OS-Architecture-Decision-Records-V1.md` | V1.1.1；修正 ADR-V1.1-002 冲突表述；新增 ADR-V1.1.1-001~004 |
| 6 | `JY-OS-Architecture-Open-Issues-V1.md` | V1.1.1；D1/D8 更新为已确认；其他保持 |
| 7 | `JY-OS-Architecture-Overview-V1.md` | V1.1.1；§3B V1.1.1 一致性要点 |
| 8 | `JY-OS-Product-Architecture-V1.md` | V1.1.1 版本头 + 数据关系口径声明（内容无实质变化） |
| 9 | `JY-OS-Security-Cost-Governance-V1.md` | V1.1.1 版本头 + §9A 引用补 §6C（内容无实质变化） |
| 10 | `JY-OS-Agent-Skill-MCP-Architecture-V1.md` | V1.1.1 版本头 + 数据关系口径声明（内容无实质变化） |
| 11 | `JY-OS-Architecture-Design-V1.1.1-Review-Changes.md` | 本文件（新增） |
| — | `JY-OS-Technology-Selection-V1.md` | 未改动（无实质变化，任务书允许） |
| — | `JY-OS-Architecture-Design-V1-Delivery.md`、`JY-OS-Architecture-Design-V1.1-Review-Changes.md` | 历史交付，保留不改写 |

> 历史说明：V1.1 的 `Review-Changes.md` 中"成功结果各自建 ChainNode""ResultAsset 0—1 ChainNode""Model 1—N Channel"等表述是 **V1.1 当时的历史记录**，已在 V1.1.1 统一废弃/升级；**不改写历史文件**，以本文件 §二/§三 与 Data-Task §5 为当前唯一口径。

---

## 五、未解决问题清单（详见 Open-Issues）

- **仍待负责人决策**（未擅自关闭）：D2 中转站协议资料、D3 价格来源、D4 免费分池数据、D5 技术体验入口期限、D6 跨渠道授权 UI、D7 安装包验证、D9 首批业务能力、D10 价格数据机制、D11 部分成功重试展示、D12 推理/创作凭证费用池。
- **D1、D8 已关闭**（负责人确认）。
- **待核实**（未编造）：U1-U7（V1 既有）、U9-U10（历史测试覆盖/价格可信度）、U11 幂等与任务查询、U12 中转站路由、U13 实际费用返回、U14 推理模型渠道定价。
- **新增待核实**：RequestAttempt.costStatus 的实际可得性；部分成功重试的新 Attempt 在 UI 如何展示（与 D11 关联）。

---

## 六、完成标准自查

| # | 标准 | 结论 |
|---|---|---|
| 1 | 四项关系与状态问题全部解决 | ✓ P0-1~P0-4 均修订，见 §一/§二/§三 |
| 2 | 各文档数据模型完全一致 | ✓ 全系统以 Data-Task §5/§5A 为唯一权威；10 份专题文档交叉检查 |
| 3 | D1、D8 状态更新准确 | ✓ Open-Issues 标记"已由负责人确认" |
| 4 | 16 条产品决策未改 | ✓ ADR 附录 A 原样保留 |
| 5 | 仅修改架构文档 | ✓ 提交仅 .md，无源码/配置/依赖 |
| 6 | 保留 V1 与 V1.1 历史交付 | ✓ 新分支，原 Commit 均未动 |

---

## 七、停止点

**STAGE1-ARCHITECTURE-DESIGN-V1.1.1：完成，等待 ChatGPT 最终审核。** 本次不授权架构冻结与正式功能开发。到此停止。
