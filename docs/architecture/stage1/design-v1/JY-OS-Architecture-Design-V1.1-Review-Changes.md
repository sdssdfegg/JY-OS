# JY-OS 架构设计 V1.1 定向修订对照表

- 任务：STAGE1-ARCHITECTURE-DESIGN-V1.1（DESIGN ONLY / 定向架构修订）
- 修订基础：`docs/stage1-architecture-design-v1@0a24bb499ded1cc8e67b188901e8e00784678fb9`（**保留不覆盖**）
- V1.1 分支：`docs/stage1-architecture-design-v1.1`
- 日期：2026-12-04
- 说明：逐项对应 ChatGPT 整体审核问题，列出修订位置、内容、未解决事项。

---

## 一、P0 问题修订对照（5 项）

### P0-1 补齐产品功能地图

- **审核问题**：整体产品架构未明确纳入 AI 图片生成与编辑、AI 视频生成、AI 虚拟试穿、电商主图、电商详情页、Agent/Skill 专业创作、未来扩展机制；且未说明这些能力如何复用统一系统。
- **修订位置**：`JY-OS-Product-Architecture-V1.md` §1A「业务创作能力地图」（新增）。
- **修订内容**：
  - 新增 7 类业务能力表（图片/视频/试穿/电商主图/电商详情页/Agent专业创作/未来扩展），逐项列出创作内容与复用的统一系统。
  - 明确硬约束：业务能力只定义"创作意图+参数 schema+结果呈现"，通过 CreationCommandRegistry 接入，**不得自建模型渠道/素材/任务/结果/创作链**；新能力=命令定义+能力声明+结果模板，不改底层。
- **未解决事项**：首批业务能力优先级/范围待负责人定（Open-Issues D9）。

### P0-2 修正多结果任务数据结构

- **审核问题**：V1 存在 `Task 1—1 ResultAsset` 与批量/多候选生成冲突。
- **修订位置**：
  - `JY-OS-Data-Task-Architecture-V1.md` §5 数据关系（修正 1:1→1:N）、§6A「多结果任务数据结构」（新增）。
  - `JY-OS-Creative-Continuity-V1.md` ChainNode 模型（`resultAssetId`→`resultAssetIds[]`）、§4A「多结果与创作链关系」（新增）。
  - `JY-OS-Canvas-Architecture-V1.md` §4 结果卡片（多结果）、§5 素材管理（CanvasNode 持 resultAssetId）。
- **修订内容**：
  - `Task 1—N ResultAsset`；每结果独立 Asset ID、独立状态（pending/succeeded/failed/cancelled）、独立预览/比较/删除/释放/继续创作。
  - 整体任务状态与结果状态关系（succeeded/partial_succeeded/failed/cancelled/…）；部分成功定义。
  - 成功结果各自建 ChainNode，失败结果保留记录用于重试/审计；CanvasNode 持 resultAssetId。
  - 数据关系一致性（P1-3 同步）：Task 1—N ResultAsset；ResultAsset 1—1 Asset；ResultAsset 0—1 ChainNode；CanvasNode *—1 ResultAsset；删除引用计数规则。
- **未解决事项**：部分成功后的重试展示策略待负责人定（Open-Issues D11）。

### P0-3 修正模型与渠道价格体系

- **审核问题**：模型免费/付费分池被等同于渠道实际价格；同模型不同渠道价格未独立记录。
- **修订位置**：`JY-OS-Model-Channel-Architecture-V1.md` §2A「价格体系修订」（新增）。
- **修订内容**：
  - 明确区分五类价格信息：①模型免费/付费分类 ②渠道实际收费规则 ③不同渠道价格差异 ④预估费用 ⑤实际费用。
  - 新增 `ChannelPricing(modelId, channelId, source, updatedAt, trustStatus)` 联合键结构——**同模型不同渠道各自一条价格记录**。
  - 价格必须展示来源/更新时间/可信状态；unverified/stale 标注且不作为自动扣费依据；分池与渠道收费解耦（免费池模型在某渠道收费时以渠道规则为准并明示）。
- **未解决事项**：所有真实价格数字、计费单位、数据来源 [待核实]，**未编造**（Open-Issues U10/D10）。

### P0-4 完善任务重试与费用安全

- **审核问题**：请求阶段、未知状态处理、幂等、同渠道安全重试、跨渠道授权、部分成功重试、防重复收费保护不完整。
- **修订位置**：
  - `JY-OS-Data-Task-Architecture-V1.md` §6B「请求阶段、重试与费用安全」（新增）。
  - `JY-OS-Security-Cost-Governance-V1.md` §9A「请求阶段与费用安全补充」（新增）。
- **修订内容**：
  - 请求阶段细分：submitted/submitting/accepted/result_returned/timeout/status_query。
  - **收费状态未知禁止盲目重发**；先经 getTaskStatus 对账，无查询能力提示用户确认。
  - 幂等请求（idempotency key）**仅在服务商支持时使用，且支持与否 [待核实]**；不支持按"未知即不重发"。
  - 同渠道安全重试条件（明确未收费/未受理）、跨渠道需用户授权+新 ChannelSelection、多结果部分成功仅重试失败结果并保留原失败记录。
  - 防重复收费：request log（阶段+幂等key+channelId+timestamp）、提交前检查 in-flight 同 intent 请求。
- **未解决事项**：真实服务商幂等支持与任务查询能力 [待核实]（Open-Issues U11）。

### P0-5 明确 Electron 进程与安全边界

- **审核问题**：需完整进程架构图，明确谁写 DB/读凭证/调外部 API，CreationCommand 定义/验证/执行权限分离。
- **修订位置**：
  - `JY-OS-Security-Cost-Governance-V1.md` §1A「Electron 进程与安全边界」（新增，含完整进程架构图与权限归属表）。
  - `JY-OS-Canvas-Architecture-V1.md` §2「权限分离（P0-5）」交叉引用。
- **修订内容**：
  - 进程图：Renderer → 受控 IPC Gateway → Main（IPC/凭证/调度）→ Domain Service + Utility Process（长任务/Provider/Adapter/MCP）→ Repository/SQLite/文件系统 + 外部服务。
  - 权限归属表：DB 写入仅 Repository；凭证仅 Main/受控 Utility 读取；外部 API 仅 Utility 调用；Renderer 不持 Key、不直连外部 API、不直接操作 SQLite。
  - CreationCommandRegistry：Renderer 仅命令定义+参数 schema 校验（声明层）；Main/IPC 用 Zod 二次校验；实际执行在 Main/Utility；Renderer 不因持有定义而获执行权限。
- **未解决事项**：无（原则性约束；[已实现] 安全基线不降低）。

---

## 二、P1 问题修订对照（4 项）

### P1-1 修正中转站 Channel 语义

- **审核问题**：需明确用户选具体可识别逻辑渠道、统一入口、多上游路由方式，不得无证据假定自定义字段/模型 ID 可选上游。
- **修订位置**：`JY-OS-Model-Channel-Architecture-V1.md` §2B「中转站 Channel 语义修订」（新增）。
- **修订内容**：relay 渠道为逻辑渠道、baseUrl 恒为中转站；`relayRouteHint` 预留但协议未确认前为空；**禁止在无协议证据时假定可通过自定义字段/模型 ID 选中某上游**；用户选可识别逻辑渠道名而非逐个配置上游。
- **未解决事项**：中转站多上游区分/路由、是否需携带渠道标识 [待核实]（Open-Issues U12）。

### P1-2 明确 Agent 推理模型与创作模型

- **审核问题**：两类模型角色需分开，Agent 不得换用户已选模型/渠道，分别配置需明确授权与费用记录。
- **修订位置**：
  - `JY-OS-Agent-Skill-MCP-Architecture-V1.md` §1A「Agent 推理模型 vs 创作模型」（新增）。
  - `JY-OS-Security-Cost-Governance-V1.md` §9B「Agent 推理模型费用」（新增）。
- **修订内容**：模型角色表（推理/创作），各自选择/渠道授权/费用记录；`modelRole: reasoning|creation` 区分；Agent 不更换任一已选；不把推理选择当创作选择；推理费用计入会话/任务并分池统计。
- **未解决事项**：推理模型渠道来源/定价/凭证是否共用 [待核实]（Open-Issues U14/D8/D12）。

### P1-3 统一数据关系

- **审核问题**：各专题 Workspace/Project、Asset/ResultAsset、Task/TaskEvent、CreationChain/ChainNode、CanvasDocument/Node/Edge、Model/Channel/ChannelSelection 关系需一致。
- **修订位置**：Data-Task §5 数据关系 + §6A、Creative-Continuity §4A、Canvas §5、Model-Channel §2B。
- **修订内容**：统一为——Workspace 1—N Project；Project 1—N CanvasDocument/Asset/CreationChain/Task；Task 1—N TaskEvent + 1—N ResultAsset；ResultAsset 1—1 Asset + 0—1 ChainNode；ChainNode 1—N ResultAsset；CanvasNode *—1 ResultAsset；Model 1—N Channel（ChannelSelection 固化）；删除规则统一引用计数。
- **未解决事项**：无（关系已统一；实现时以 Data-Task §5/§6A 为准）。

### P1-4 DX-OS 参考边界

- **审核问题**：保留诚实声明，无新资料不得虚构。
- **修订位置**：`JY-OS-Product-Architecture-V1.md` §6「DX-OS 参考边界」及 Open-Issues §5（V1 已存在，V1.1 复核保留）。
- **修订内容**：明确未访问私有源码/完整资料；不声称完整复刻、不复制未授权资源；未来可通过负责人提供的截图/演示/公开资料在 V1.1+ 对照，不改 16 条决策。
- **未解决事项**：无新合法资料（Open-Issues U7）。

---

## 三、更新文件清单（V1.1 相对 V1）

| # | 文件 | 修订摘要 |
|---|---|---|
| 1 | `JY-OS-Product-Architecture-V1.md` | 版本 V1.1；§1A 业务能力地图（P0-1）；§6 DX-OS 边界复核 |
| 2 | `JY-OS-Canvas-Architecture-V1.md` | 版本 V1.1；§2 命令权限分离（P0-5）；§4 多结果卡片（P0-2）；§5 CanvasNode→ResultAsset（P1-3） |
| 3 | `JY-OS-Model-Channel-Architecture-V1.md` | 版本 V1.1；§2A 价格体系（P0-3）；§2B 中转站语义（P1-1） |
| 4 | `JY-OS-Creative-Continuity-V1.md` | 版本 V1.1；ChainNode resultAssetIds（P0-2）；§4A 多结果与创作链（P0-2/P1-3） |
| 5 | `JY-OS-Data-Task-Architecture-V1.md` | 版本 V1.1；§5 关系修正 1:N（P1-3）；§6A 多结果（P0-2）；§6B 重试费用安全（P0-4） |
| 6 | `JY-OS-Agent-Skill-MCP-Architecture-V1.md` | 版本 V1.1；§1A 推理/创作模型分离（P1-2） |
| 7 | `JY-OS-Security-Cost-Governance-V1.md` | 版本 V1.1；§1A 进程安全边界（P0-5）；§9A 费用安全（P0-4）；§9B 推理费用（P1-2） |
| 8 | `JY-OS-Architecture-Decision-Records-V1.md` | 版本 V1.1；新增 ADR-V1.1-001~007 |
| 9 | `JY-OS-Architecture-Open-Issues-V1.md` | 版本 V1.1；新增 D9-D12、U11-U14 |
| 10 | `JY-OS-Architecture-Overview-V1.md` | 版本 V1.1；§3A V1.1 修订要点 |
| 11 | `JY-OS-Technology-Selection-V1.md` | **未改动**（任务书允许：无实质变化不重复修改） |
| 12 | `JY-OS-Architecture-Design-V1.1-Review-Changes.md` | 本文件（新增，修订对照） |
| 13 | `JY-OS-Architecture-Design-V1-Delivery.md` | V1 交付报告，保留为历史（未改动） |

> 说明：V1.1 文档沿用 V1 文件名（在 V1.1 分支上修订），文件内版本头已标注 V1.1 与原 V1 Commit；原 V1 交付 `0a24bb4` 在 `docs/stage1-architecture-design-v1` 分支完整保留，未被覆盖。

---

## 四、完成标准自查

| # | 标准 | 结论 |
|---|---|---|
| 1 | 五项 P0 全部明确修订 | ✓ 见第二节，均有修订位置与内容 |
| 2 | 四项 P1 处理或保留待核实 | ✓ P1-1/2/4 保留待核实项；P1-3 关系已统一 |
| 3 | 各专题数据关系一致 | ✓ 以 Data-Task §5/§6A 为统一口径 |
| 4 | 16 条产品决策未改 | ✓ ADR 附录 A 原样保留 |
| 5 | 未编造中转站/价格/DX-OS | ✓ 全部 [待核实]，无具体接口/价格/模型数字 |
| 6 | 修改仅限架构文档 | ✓ 提交仅 .md，无源码/配置/依赖 |
| 7 | 保留原 V1 不覆盖 | ✓ V1.1 新分支，原 Commit 未动 |

## 五、未解决事项汇总（详见 Open-Issues D9-D12 / U11-U14）

- D9 首批业务能力范围；D10 价格数据来源；D11 部分成功重试展示；D12 推理/创作凭证费用池。
- U11 幂等与任务查询支持；U12 中转站路由机制；U13 实际费用返回；U14 推理模型渠道/定价。
- 既有 U1-U10（V1）仍有效，未关闭。

## 六、停止点

**STAGE1-ARCHITECTURE-DESIGN-V1.1：完成，等待 ChatGPT 第二次整体审核。** 本次不授权架构冻结、不授权正式功能开发。到此停止。
