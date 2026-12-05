# JY-OS 数据、存储、任务系统与模块边界 V1

- 版本：**V1.1.3（Task 与 RequestAttempt 最终数据关系修订，DESIGN ONLY）** — 修订见 `JY-OS-Architecture-Design-V1.1.3-Review-Changes.md`
- 基线：`feat/ui-04-desktop-experience-01` @ `1345d0045896fd8ae5fff76d5da57e2a25aa2f3f`
- 历史交付：V1 `0a24bb4`、V1.1 `f742cd5`、V1.1.1 `63512c0`、V1.1.2 `b3a5d42`（均保留不覆盖）
- 证据标记：[负责人决策] / [已实现] / [原型] / [现有文档] / [建议] / [待核实]
- 关联：Product / Canvas / Model-Channel / Creative-Continuity / Agent-Skill-MCP / Security-Cost 文档

---

## 第一部分：核心模块边界（任务书专题 5）

### 1. 模块职责矩阵

| 模块 | 职责 | 输入 | 输出 | 依赖 | 数据归属 | 不负责 |
|---|---|---|---|---|---|---|
| **App Shell** | 导航/窗口/主题/菜单/全局快捷键 | 用户操作 | 页面切换 | 无业务依赖 | UI 偏好 | 业务生成 |
| **Workspace/Project** | 工作区/项目生命周期与上下文 | 用户选择 | workspaceId/projectId | Storage | 工作区/项目表 | 模型请求 |
| **Canvas** | 画布文档/节点/边/视口/选择/命令呈现 | 用户编辑、Asset/Task 引用 | CanvasDocument、选择事件 | CanvasEngineAdapter、Asset、Task（读状态） | 画布文档/节点/边 | 直接调模型 API、管理文件 |
| **CreationCommand** | 三入口共享的创作命令注册/执行 | 选中素材+参数+模型渠道 | Task 提交请求 | Model/Channel、Task | 命令定义（代码） | UI 渲染 |
| **Workflow**（可选，后置） | 多步骤自动化编排（复用任务协议） | 流程定义 | 任务序列 | Task | 工作流定义 | 自由画布体验 |
| **Asset Manager** | 图片/视频/文件导入、元数据、缩略图、引用计数 | 文件/生成结果 | Asset ID、缩略图 | Storage、Utility Process | 素材表 + 文件目录 | 决定提示词 |
| **Model** | 模型注册表、能力、免费/付费分池 | 模型目录数据 | modelId、capabilities | —（元数据） | 模型表 | 渠道选择逻辑 |
| **Channel** | 渠道注册、官方/中转分类、按模型过滤、选择锁定 | 渠道元数据、用户选择 | channelId、Base URL、凭证引用 | Model | 渠道表 + ChannelSelection | 执行 HTTP 调用 |
| **Provider/Adapter** | 统一能力接口 + 官方/中转协议适配 + 能力协商 | Task（含 ChannelSelection） | 生成结果/任务状态 | Channel（读配置）、安全凭证 | 无持久数据（适配器） | 业务逻辑 |
| **Task Engine** | 任务队列/状态机/取消/重试/恢复/进度/费用记录 | CreationCommand 提交 | 任务状态事件、结果 Asset | Provider、Storage、Utility Process | 任务表 + 事件表 | 决定 Agent 目标 |
| **Agent Runtime** | 目标理解、计划、工具调用、结果汇总 | 用户目标、当前选择 | 任务/画布更新 | Tool Registry、Task、Model/Channel（读取选择） | Agent 会话/运行记录 | 绕过用户选择、直接执行 Shell |
| **Skill** | 专业方法封装（文本/输入输出 schema） | Skill 包 | 可复用方法定义 | Tool Registry（显式授权） | Skill 元数据 | 自动获得系统权限 |
| **MCP Gateway** | 外部工具连接、权限、调用审计 | MCP Server 配置 | 工具调用结果 | Utility Process（隔离） | 工具调用记录 | 自动信任外部工具 |
| **History/Version** | 创作链、版本树、来源血缘 | ChainNode 事件 | 历史版本、创作链视图 | Asset、Task、Canvas（读） | 创作链表/版本表 | 生成新内容 |
| **Storage** | SQLite + 文件存储 + 迁移 + 备份 + 单写者协调 | Repository 调用 | 持久化数据 | 文件系统 | 物理数据（表/文件） | 业务规则 |
| **用户/项目/工作区** | 用户偏好、项目上下文（本地优先） | 用户操作 | 上下文标识 | Storage | 项目/工作区表 | 云端账号（后置） |

### 2. 依赖方向（[建议] 单向，禁止环）

```
UI（Shell/Canvas/Agent UI/面板）
  → 领域层（Canvas / CreationCommand / Model / Channel / Task / Asset / History / Agent）
    → Repository 接口
      → Storage（SQLite + 文件）
  Domain → Provider/Adapter → 外部 API（官方直连 / 中转站）
  Agent → Tool Registry（Skill/MCP）→ Task Engine
```

硬约束（[建议]）：
- UI 不直接操作 SQLite、不直接调模型 API、不保存明文凭证。
- Provider 不 import Canvas UI；Canvas 不直接调 Provider（经 CreationCommand → Task）。
- **Agent 只能读取用户已选的 Model/Channel，不得修改**（[负责人决策] 14）。
- 创作关系与历史版本归属 History/Version 模块，不塞进 Canvas 或 Task。
- 模块通过公开接口/事件协作，不依赖其他模块私有文件（沿用 AGENTS.md §6）。

### 3. 关键边界裁决（[建议]，回应前次差距审查 M1-M8）

| 边界 | 裁决 |
|---|---|
| Canvas vs Workflow | Canvas 为自由创作画布，连线仅表达来源引用；Workflow 后置，复用 Task 协议，不做成同一页面 |
| Canvas vs Asset | 节点持 Asset ID 引用，不复制二进制；删除区分引用移除/磁盘删除 |
| Model vs Channel | 两个独立模块（见 Model-Channel 文档）；Channel 选择锁定属 Channel 模块 |
| Agent vs 用户选择 | Agent 继承用户 Model/Channel，改渠道必须回到用户（见 Agent 文档） |
| 正式 app vs 原型 | 构建时生成静态产物、运行时独立加载；正式 app 运行时不依赖原型源码（[已实现]） |
| 创作历史归属 | History/Version 模块统一管创作链与版本，Canvas 只呈现 |

---

## 第二部分：数据、存储与任务系统

### 4. SQLite 与文件存储职责（[现有文档] 总设计书 §5 + [建议]）

- **SQLite（结构化）**：workspace、project、canvas_documents、canvas_nodes、canvas_edges、assets（元数据）、tasks、task_events、models、channels、model_channel_availability、channel_selection、creation_chains、chain_nodes、versions、tasks 费用字段、agent_sessions/runs、tool_calls、skills、schema_migrations。
- **文件系统（大文件）**：`assets/originals`（原始素材）、`generated`（生成结果）、`thumbnails`（缩略图）、`derived`（派生）、`exports`（导出）、`backups`（备份）；工作区独立目录。
- 大图片/视频二进制**不进 SQLite**；只存路径/哈希/尺寸/引用。
- WAL 模式、单写者协调、本机 NTFS（[现有文档] 已核实不支持网络文件系统）。

### 5. 数据关系（V1.1.1 统一口径，全系统唯一事实来源）

> **本节是全项目数据关系的唯一权威口径**，其他所有专题文档（Creative-Continuity / Canvas / Model-Channel / Security-Cost / Overview / ADR）必须与本表一致。V1、V1.1 中冲突表述在此统一。

```
Workspace 1—N Project
Project 1—N CanvasDocument ; 1—N Asset ; 1—N CreationChain ; 1—N Task
CanvasDocument 1—N CanvasNode ; CanvasNode 0—N CanvasEdge（来源引用，可选）
Asset 1—N CanvasNode 引用（CanvasNode 以 Asset ID 引用素材）      [P0-3]
CreationChain 1—N ChainNode ; ChainNode N—N ChainNode（parent 血缘，可分支）
Task 1—1 ChainNode ; ChainNode 1—1 Task                          [P0-1 统一]
Task 1—N ChannelSelection（初始选择 + 授权后的后续选择，均保留不覆盖）[V1.1.2 P0-1]
Task 1—N TaskEvent ; Task 1—N RequestAttempt                      [P0-4]
RequestAttempt 1—1 ChannelSelection（每次请求明确关联本次使用的选择）[V1.1.2 P0-1]
RequestAttempt 0—N ResultAsset（一次请求可返回 0..N 个结果；经 RequestAttemptResult 关联）[V1.1.3 P0-2]
ResultAsset 1—N RequestAttempt（经 RequestAttemptResult 追溯产生它的请求）[V1.1.3 P0-2]
Task 1—N ResultAsset ; ChainNode 1—N ResultAsset                  [P0-1 统一]
ResultAsset 1—1 Asset（assetId，每个结果对应一个 Asset）           [P0-3]

RequestAttemptResult（关联实体，V1.1.3）
  attemptId (FK→RequestAttempt), resultId (FK→ResultAsset),
  relation: generated|retry_target|retry_result,
  createdAt
  // 主外键：attemptId + resultId 联合；基数：Attempt 0—N Result，Result 1—N Attempt
CanvasNode 0—1 ResultAsset ID（生成结果可额外保留，用于追溯任务来源/状态）[P0-3]
Model N—N Channel（经 ModelChannelAvailability 维护支持关系）      [P0-2]
ChannelPricing 以 (modelId, channelId) 为联合识别条件             [P0-2]
```

**V1.1.1 核心统一（P0-1/P0-2/P0-3）：**
1. **一次创作步骤 = 一个 Task = 一个 ChainNode**（1:1）；这一个步骤产出 N 个 ResultAsset，ChainNode 关联这 N 个结果（1—N）。**不再有"每个成功结果各自建 ChainNode"的表述**——那与"一个 ChainNode 产生多个结果"冲突，已废弃。
2. 从**单个结果**继续创作时：新建**另一个 Task + 另一个 ChainNode**，其 parent 指向该结果所在的原 ChainNode，形成新的创作分支（血缘分支在 ChainNode 层，不在 ResultAsset 层）。
3. 失败/取消结果保留审计记录（ResultAsset），**但不生成成功结果的创作分支**（不作为继续创作的 parent）。
4. Model N—N Channel 经 `ModelChannelAvailability` 维护；**一个 Task 可保留多条 ChannelSelection**（初始 + 用户授权后的后续选择，历史不覆盖），每次 RequestAttempt 明确关联其中一条；ChannelPricing 联合键 (modelId, channelId)。**V1.1.1 的 `Task 1—1 ChannelSelection` 表述已修正**。
5. CanvasNode 以 **Asset ID** 引用素材（P0-3）；生成结果可额外保留 ResultAsset ID 用于追溯。**删除 CanvasNode 不删除 Asset**；删除 ResultAsset 不得删除仍被其他画布/创作链引用的 Asset 文件（引用计数，见 §5A）。

### 5A. 删除规则与引用计数（V1.1.1，P0-3）

| 删除对象 | 规则 |
|---|---|
| CanvasNode | 仅移除画布节点，不删除其引用的 Asset；若 Asset 无其他引用可提示用户清理 |
| ResultAsset | 不直接删除仍被其他 CanvasNode / ChainNode 引用的 Asset 文件；仅移除结果记录或按引用计数处理 |
| Asset | 被引用时禁止从磁盘永久删除，仅"从项目移除"；无引用且用户确认后才删文件 |
| Task / ChainNode | 删除前检查其 ResultAsset / 子 ChainNode 引用，保留审计记录 |

### 6. 任务状态机（[现有文档] + [建议]）

```
queued → running → succeeded
running → failed → queued（用户手动重试，同渠道）
running → cancelled
running → unknown → reconcile_required → succeeded/failed/queued
running → retry_wait → queued（同渠道，指数退避，有上限）
```

- 字段：taskId、type、status、inputSnapshot、outputAssetRef、progress、retryCount、costEstimate、actualCost、timestamps、errorCode；如需展示当前选择可加 `currentSelectionSnapshot?`（**仅供展示，不作为历史关系来源或调用决策依据**，可由最新 ChannelSelection 重算）。历史选择通过 Task 关联的 1—N ChannelSelection 查询。
- **收费安全**（[现有文档] 总设计书 §7.4）：请求可能已到达供应商但无响应 → 标 `unknown/reconcile_required`，**先查任务状态，禁止盲目自动重发收费任务**。
- 重试 scope：同渠道重试（默认）vs 跨渠道切换（用户明确授权，见 Model-Channel 文档）。

### 6A. 多结果任务数据结构（V1.1 新增，P0-2）

**核心修正：一个 Task 可以产生 N 个 ResultAsset，支持批量图片/视频与多结果生成。**

```
Task {
  taskId, type, requestSnapshot,
  // V1.1.3：不再有单数 channelSelection 字段。
  // Task 通过 taskId 关联 1—N 条 ChannelSelection（历史关系的唯一来源）。
  currentSelectionSnapshot?,   // 仅"当前展示快照"，非历史关系来源；可随时重算自最新的 ChannelSelection
  status,            // 整体状态：见下
  progress, resultCount, expectedCount,
  retryCount, costEstimate, actualCost, timestamps
}

ResultAsset {
  resultId, taskId, assetId,      // 每个结果独立 Asset ID；ResultAsset 1—1 Asset
  chainNodeId,                    // 所属创作步骤的 ChainNode（与 Task 1:1 的那个）
  // V1.1.3：经 RequestAttemptResult 追溯产生它的 RequestAttempt（不在此放单数 attemptId）
  status: pending|succeeded|failed|cancelled,
  errorCode?, costInfo?,
  previewRef, createdAt
}
```

- **一个任务 N 个结果**：批量图片/视频、多候选生成均在一个 Task 下登记多个 ResultAsset；每个 ResultAsset 独立 Asset ID。
- **部分成功**：任务整体状态 `partial_succeeded`（部分成功部分失败）；单个结果可独立 succeeded/failed/cancelled。结果级失败不影响其他结果。
- **结果级操作**：每个 ResultAsset 可独立预览、比较、删除、释放到画布、继续创作（见 Canvas/Creative-Continuity 文档）。
- **创作链关系（V1.1.1 统一）**：**一个 Task = 一个 ChainNode**，该 Task 的 N 个 ResultAsset 全部关联到这同一个 ChainNode（`ChainNode 1—N ResultAsset`）。**不再"每个成功结果各自建 ChainNode"**。
- **从单个结果继续创作（P0-1）**：以某个成功结果为输入发起新创作 → 新建**另一个 Task + 另一个 ChainNode**，新 ChainNode 的 parent 指向原 ChainNode，形成**新的创作分支**。分支发生在 ChainNode 层；兄弟结果仍归属原 ChainNode。
- **失败/取消结果**：保留审计记录（ResultAsset），**不生成成功结果的创作分支**，不作为继续创作的 parent。
- **整体任务状态与结果状态关系**：整体 `succeeded` = 全部结果成功；`partial_succeeded` = 有成功有失败；`failed` = 全部失败；`cancelled` = 用户取消；`running/queued/unknown/reconcile_required` 为进行中/未知状态。**Task 取消时，已成功产生的 ResultAsset 必须保留，不得因 Task 取消丢失**（P0-4 第 8 条）。
- **CanvasNode 关系（P0-3）**：CanvasNode 以 Asset ID 引用素材；对生成结果**可额外保留 resultAssetId** 用于追溯任务来源/状态/生成信息；不直接绑定 Task。

**数据关系一致性（V1.1.3 统一口径，与 §5 一致）**：`Task 1—1 ChainNode`；`Task 1—N ResultAsset`；`ChainNode 1—N ResultAsset`；`ResultAsset 1—1 Asset`；`CanvasNode 0—1 resultAssetId`（额外追溯字段）。删除规则见 §5A 引用计数。

### 6A-1. Task 与 ChannelSelection 关系（V1.1.3 新增，P0-1）

- **Task 通过 `taskId` 关联 1—N 条 ChannelSelection**，历史关系的唯一来源是 ChannelSelection 表（按 taskId 查询），**不是 Task 上的任何单数字段**。
- V1.1.2 中 `Task { ..., channelSelection(锁定) }` 单数示例**已废弃**——容易被理解为 Task 只持一条选择，与"Task 1—N ChannelSelection"矛盾。
- 若 UI 需要展示"当前选择"，可保留 `currentSelectionSnapshot?`，但**明确标注它只是展示快照**（可由最新 ChannelSelection 重算），**不是历史关系的唯一来源**；不得用它做调用决策或审计依据。
- 每条 ChannelSelection 保留独立 `selectionId`；初始选择（`isInitial=true`）与后续用户授权选择均保留，不覆盖历史。
- 每个 RequestAttempt 通过 `selectionId` 关联本次实际使用的那条 ChannelSelection。

### 6A-2. RequestAttempt 与多结果关系（V1.1.3 新增，P0-2）

**核心：一个 RequestAttempt 可以产生 0 到 N 个 ResultAsset；通过关联实体 `RequestAttemptResult` 表达双向关系（主外键与基数明确）。**

```
RequestAttemptResult {
  attemptId (FK → RequestAttempt.attemptId),
  resultId  (FK → ResultAsset.resultId),
  relation: generated | retry_target | retry_result,
  createdAt
  // 主键：(attemptId, resultId, relation) 或加 lineNo 区分同类多条
  // 基数：RequestAttempt 0—N ResultAsset；ResultAsset 1—N RequestAttempt
}
```

| 场景 | Attempt ↔ Result 关联方式 |
|---|---|
| 初始批量请求返回 N 个结果 | 1 个 Attempt A1 → N 条 `relation=generated`（R1..RN）；每个 Result 记录可经 RequestAttemptResult 反查 A1 |
| 部分成功（R1/R3 成功、R2 失败） | A1 → R1/R3 `generated`（成功）；A1 → R2 `generated`（失败记录，status=failed）。成功/失败结果都关联原 Attempt，区分在 ResultAsset.status |
| 失败重试（R2 失败后重试） | 新 Attempt A2 → R2 `retry_target`（追溯原失败）；A2 → R4 `retry_result`（新成功 ID）。R4 归属原 Task + 原 ChainNode |
| 部分成功重试（0 结果，如仅查询状态） | Attempt A3 可以 0 条 ResultAsset（如 status_query 未产生新结果），仍保留费用/渠道/状态审计 |

**规则（P0-2 全 10 条落实）：**
1. 每次实际请求建独立 RequestAttempt，不覆盖历史。
2. 已成功 ResultAsset（R1/R3）绝不重新生成。
3. 失败历史 ResultAsset（R2）保留不覆盖。
4. 重试成功用新 ResultAsset ID（R4），不复用失败 ID。
5. R4 仍归属原 Task + 原 ChainNode。
6. 三者关联：Attempt A2 以 `retry_target→R2` + `retry_result→R4` 串联失败记录与新成功结果；R4 反向经 RequestAttemptResult 追溯 A2。
7. 关系基数不变：`Task 1—1 ChainNode`、`ChainNode 1—N ResultAsset`。
8. 每次 Attempt 保留费用（costStatus/actualCost）、渠道（selectionId→ChannelSelection）、状态（requestStage）与审计记录。
9. RequestAttemptResult 为主外键明确的关联实体（上示），替代原"ResultAsset 上单数字段"的含糊表达。
10. 不假定任何外部接口能力；真实服务商行为 [待核实]。

### 6B. 请求阶段、重试与费用安全（V1.1 新增，P0-4）

**请求生命周期阶段（用于精确判定费用状态）：**
```
submitted(提交前) → submitting(提交中) → accepted(服务商已接收) → result_returned(结果返回)
                                          └→ timeout(超时，状态未知)
                                          └→ status_query(查询服务商状态)
```

- **提交前**：记录 intent 与 costEstimate；尚未发生外部请求，取消无费用。
- **提交中/未知**：网络超时无响应 → 标 `unknown/reconcile_required`，**优先查询服务商任务状态**（Provider `getTaskStatus`），**禁止盲目重发**。
- **已接收**：服务商确认接收，可能产生费用；即使本地未拿到结果也不得假定未收费。
- **幂等请求 [待核实]**：若服务商支持 idempotency key，任务携带稳定 key 以便安全重试；**真实服务商是否支持幂等与任务查询继续标记 [待核实]**，不支持时按"未知即不重发"处理。
- **同渠道安全重试条件**：仅在明确未收费或服务商确认未受理时允许；指数退避 + 最大次数；对 `accepted/unknown` 状态默认不自动重试。
- **跨渠道切换（V1.1.2 统一）**：必须用户明确授权（记录授权信息，见 Model-Channel/Security-Cost 文档），**在原 Task 下生成新的 ChannelSelection 记录**（不覆盖初始选择）；新 RequestAttempt 关联这条新选择；不继承旧渠道的费用状态。**同渠道重试继续使用原 ChannelSelection**。
- **多结果部分成功重试（V1.1.2 统一）**：仅对 failed/cancelled 的 ResultAsset 重试；**已成功的 ResultAsset 绝不重新生成**；失败的历史 ResultAsset 记录保留、不被覆盖；**重试成功时使用新的 ResultAsset ID**（不复用失败结果 ID），新 ResultAsset 仍归属**原 Task 和原 ChainNode**；重试的 RequestAttempt 同时关联原失败 resultId（作为 `retryOf` 追溯）与新 ResultAsset。
- **防重复收费保护**：每次外部请求写 request log（阶段+幂等 key+channelId+timestamp）；提交前检查是否存在相同 intent 的 in-flight 请求；费用状态未知的任务需 reconcile 后才允许新请求。

### 6C. RequestAttempt 实体与三层状态（V1.1.1 新增，P0-4）

> **三层状态分离**：Task 负责整体创作任务状态；ResultAsset 负责单个结果状态；**RequestAttempt 负责一次实际请求的生命周期**。重试必须可追溯到原请求。

```
RequestAttempt {
  attemptId, taskId,
  selectionId,         // V1.1.2：明确关联本次使用的 ChannelSelection（1—1）
  // V1.1.3：不再放单数 resultId / retryOf / newResultId。
  // 与 ResultAsset 的多结果关系统一经 RequestAttemptResult 关联实体表达（见 §6A-2）。
  modelId, channelId,  // 本次请求实际使用的模型/渠道（来自 selectionId 指向的 ChannelSelection）
  requestStage,        // submitted|submitting|accepted|result_returned|timeout|status_query
  idempotencyKey?,     // 服务商支持时（[待核实] 是否支持）
  submittedAt?, acceptedAt?, completedAt?,
  providerTaskId?,     // 可得时
  errorCode?,
  costStatus,          // unknown|not_charged|charged|refunded（[待核实] 可得性）
  actualCost?          // 可得时
}
```

**关系（V1.1.3 最终）：** `Task 1—N RequestAttempt`；`RequestAttempt 1—1 ChannelSelection`；`RequestAttempt 0—N ResultAsset` 与 `ResultAsset 1—N RequestAttempt`（**均经 RequestAttemptResult 关联实体表达，见 §6A-2**）；**每次重试创建新 Attempt，不覆盖原 Attempt**。

**V1.1.3 关联规则（P0-1/P0-2 强制）：**
1. **ChannelSelection 多条保留**：Task 通过 taskId 关联多条 ChannelSelection（初始 + 用户授权后的后续选择），全部保留不覆盖；同渠道重试沿用原选择，跨渠道重试用新选择（需用户授权 + 授权信息记录）；每个 RequestAttempt 的 `selectionId` 明确指向本次使用的一条；Task 上若有当前选择仅作展示快照，非历史唯一来源。
2. **RequestAttempt ↔ ResultAsset 多结果关联**：每次实际请求建独立 Attempt；一个 Attempt 可产生 0—N 个结果；已成功 ResultAsset 不重新生成；失败历史 ResultAsset 保留不覆盖；重试成功用**新 ResultAsset ID**，新结果仍归属原 Task + 原 ChainNode；三者经 RequestAttemptResult（relation=generated/retry_target/retry_result）串联，详见 §6A-2。
3. **关系不变**：Task 1—1 ChainNode、ChainNode 1—N ResultAsset 保持不变；新增结果只是 ChainNode 关联的又一条 ResultAsset。

**部分成功任务重试的决策（P0-4 第 7 条，明确立场 [建议]）：**
- **采用"在原 Task 下建立新 RequestAttempt"，不创建新 Task**。理由：
  1. 创作步骤语义未变（仍是同一个 ChainNode），从用户视角是"同一个创作任务的补跑"，应保持 Task/ChainNode 1:1 与创作链血缘稳定。
  2. 已成功的结果属于原 Task，不重新生成（P0-4 第 5 条）；新 Attempt 仅针对 failed/cancelled 的 ResultAsset。
  3. 新 Attempt 记录新的一次请求（含幂等 key、阶段、费用），可追溯到原请求；若需换渠道，新 Attempt 用新 ChannelSelection（用户授权）但仍挂在同一 Task 下，费用独立记录。
- 例外：若用户明确要求"重新发起一次全新创作"（改变参数/模型/渠道意图），则创建新 Task + 新 ChainNode（属于新的创作步骤，见 §6A 继续创作）。

**取消时的结果保留（P0-4 第 8 条 [建议]）：** Task 取消时，已成功产生的 ResultAsset **必须保留**（含其 Asset 文件与 ChainNode 关联）；取消仅停止未完成的 RequestAttempt 与 pending 结果，不回滚已成功结果，不删除其 Asset。

### 7. 图片/视频异步任务（[建议]）

- 提交 → 任务 ID → 状态轮询（Provider 抽象 `getTaskStatus`）→ 完成下载 → Asset 登记 → 事件推 UI。
- 视频通常耗时更长：进度事件、可取消、下载超时与校验、缩略图/首帧提取（Utility Process）。
- 不阻塞画布主交互（[现有文档] 原则：UI 与任务分离）。
- [待核实] 中转站/官方的异步接口细节（见 Model-Channel/Open-Issues）。

### 8. 异常退出与恢复（[建议]）

- 任务持久化：启动时扫描 `running/unknown/reconcile_required` 任务，尝试查询真实状态；不可安全判定的标记待用户确认。
- 画布自动保存：防抖 + Save Barrier（关闭窗口前等待写入）；崩溃后从最后一致性状态恢复。
- 文件写入：临时文件 + 原子替换；批量删除有确认/回收站机制。
- 备份/迁移：schema 版本号 + 迁移脚本 + 迁移前备份；导出工作区默认不含凭证。

### 9. 与原型的区别（[原型] ≠ 正式）

原型 localStorage 300ms 防抖 + 显式快照恢复、Mock Task 状态、内存 undo 栈——**仅历史验证资产**。正式层按本章 SQLite + 文件 + 状态机 + 版本树设计；不把原型持久化当产品级方案。

### 10. 验证门禁（[建议]）

① 自动化：状态机迁移、迁移脚本、备份恢复、任务取消/重试/费用未知；② Windows 真机：任务期间画布响应、视频预览；③ 负责人验收：创作链恢复流程；④ 安装包测试：干净机器数据目录创建与升级保留。历史测试对应 Commit 见 Open-Issues，不推定当前基线全通过。

---

**状态：设计完成（DESIGN ONLY）。**
