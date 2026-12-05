# JY-OS 架构决策记录 V1.1.2（ADR 集合，基于 V1.1.1 一致性修订）

- 版本：**V1.1.3（Task 与 RequestAttempt 最终数据关系修订，DESIGN ONLY）** — 修订见 `JY-OS-Architecture-Design-V1.1.3-Review-Changes.md`
- 基线：feat `1345d00` / main `44127a3`；历史交付 V1 `0a24bb4`、V1.1 `f742cd5`、V1.1.1 `63512c0`、V1.1.2 `b3a5d42`（均保留不覆盖）
- 说明：本文件记录 V1 整体架构设计中的关键决策。所有决策**尚未冻结**，最终由 ChatGPT 负责人裁决。文中"决定"均指本设计的建议立场。
- 证据标记：[已实现] / [原型] / [负责人决策] / [待核实]

---

## ADR-V1-001：架构设计基线采用双轨引用，实现基线唯一

- **状态**：Accepted
- **背景**：main（治理基线 `44127a3`）与 feat（实现基线 `1345d00`）相差 106 提交；功能分支 HEAD 多为 feat 祖先；spike 连线修复为分叉。
- **决定**：整体架构设计以 `feat/ui-04-desktop-experience-01@1345d00` 为**唯一实现基线**，以 main@44127a3 为治理/文档基线；不合并分支、不改 main、不重写历史。
- **代价**：设计文档需双轨引用；后续合并 main 时需同步 ADR。
- **回退**：负责人可指定其他基线，届时重做现状盘点。

## ADR-V1-002：以 React Flow 为正式画布引擎底座，CanvasEngineAdapter 隔离

- **状态**：Accepted
- **背景**：R2 三路线 1080 样本 + 真机验证；负责人已认可"以 @xyflow/react 为底座，不重搭画布"；连线修复真机通过。
- **决定**：正式画布以 React Flow 为底层（节点/端口/连线/视口/选择），JY-OS 上层实现创作体验；CanvasDocument 等自有中立模型，不持久化 React Flow 内部对象；PixiJS 混合仅在真实瓶颈出现时评估。
- **代价**：需要 Adapter 层；高密度媒体场景需持续监测。
- **回退**：若实测证明瓶颈，按 Adapter 契约切换渲染实现，不改业务数据。

## ADR-V1-003：三入口共享 CreationCommandRegistry，不做三套创作系统

- **状态**：Accepted
- **背景**：负责人要求快捷工具栏、右键菜单、固定创作面板共享创作能力。
- **决定**：唯一命令注册中心定义命令/参数 schema/能力要求/可用性；三入口只是 UI 触发；可用性由统一 `canExecute` 判定。
- **代价**：命令抽象需提前设计好；复杂交互需扩展 schema。
- **回退**：无（原则性约束）。

## ADR-V1-004：模型与渠道分离，Channel 为一等模块

- **状态**：Accepted
- **背景**：原 Provider 设计不区分模型与渠道；负责人要求菜单分离、1:N、分池、官方/中转站区分、选择锁定。
- **决定**：新增 Model 与 Channel 两个独立领域模块；`model_channel_availability` 多对多；任务创建时固化 `ChannelSelection.locked=true`；渠道菜单按所选模型过滤并分组显示。
- **代价**：数据模型与 UI 选择流程新增复杂度；元数据来源待核实。
- **回退**：负责人可裁决渠道元数据来源后再细化。

## ADR-V1-005：官方 API 直连；非官方聚合统一走静音中转站

- **状态**：Accepted
- **背景**：负责人明确 `https://api.jingyin.online/` 为统一入口，不得让用户逐个配置上游。
- **决定**：Channel 分 `official`/`relay`；relay 类型 Base URL 唯一；同一模型的官方渠道与中转渠道分别展示；不为每个上游生成用户可配置项。
- **代价**：中转站协议/模型/价格 [待核实]，Adapter 需预留扩展点。
- **回退**：若中转站不可用，提示用户选择官方渠道（若该模型支持），不静默切。

## ADR-V1-006：禁止静默切换渠道；跨渠道切换需用户明确授权

- **状态**：Accepted
- **背景**：用户资费与信任风险；Agent 可能"优化"渠道。
- **决定**：任务执行全程只读锁定选择；同渠道重试与跨渠道切换区分；任何 `channelId` 变更需用户确认并记录 `authorizedBy=user`；Agent 工具集不含 `switchChannel`。
- **代价**：失败恢复路径需要用户参与。
- **回退**：无（原则性约束）。

## ADR-V1-007：创作链为数据血缘，不是工作流执行图

- **状态**：Accepted
- **背景**：负责人强调自由画布为主、不强制连线，且要保存完整创作链。
- **决定**：创作链以 ChainNode 血缘记录（输入/参数/模型/渠道/结果/父节点）；用户通过继续创作/组合创作隐式构建；画布连线仅可视化来源引用，不触发执行；Workflow 如需要则后置并复用 Task 协议。
- **代价**：血缘查询与版本树实现复杂度。
- **回退**：无（原则性约束）。

## ADR-V1-008：正式持久化用 SQLite + 文件系统，原型 localStorage 仅历史证据

- **状态**：Accepted（SQLite 正式运行环境仍需实施阶段验证）
- **背景**：原型 localStorage 快照不可作为产品级持久化；总设计书已有 SQLite/文件方案。
- **决定**：正式层采用 SQLite（结构化）+ 文件目录（大文件）+ WAL + 单写者 + 迁移/备份；原型持久化不迁移到产品代码。
- **代价**：原生模块 ABI rebuild [待核实]。
- **回退**：若驱动不可用，先验证 prebuild/工具链，不擅自换数据库。

## ADR-V1-009：Agent/Skill/MCP 服从用户 Model/Channel 选择，最小权限

- **状态**：Accepted
- **背景**：Agent 可能绕过用户选择或越权。
- **决定**：Agent 只读继承用户选择，不持有 switchChannel；Skill 不自动获得系统权限；MCP 隔离子进程、逐项授权、调用审计；对话可删除/重启/继续。
- **代价**：部分自动化需用户确认。
- **回退**：无（原则性约束）。

## ADR-V1-010：验证门禁四类独立，历史证据标注 Commit 不推定当前通过

- **状态**：Accepted（安装包不得标记为已验证）
- **背景**：历史测试跨多 Commit；安装包未验证；负责人要求真机验收。
- **决定**：自动化测试 / Windows 本机真机 / 负责人操作验收 / 正式安装包测试四类独立记录；每条历史证据标 Commit；不把原型测试当正式产品测试。
- **代价**：文档与流程成本增加。
- **回退**：无（原则性约束）。

## ADR-V1-011：保留技术体验入口，正式画布与新能力另建

- **状态**：Accepted（现阶段保留技术体验入口；最终下线时间仍由 D5 决定）
- **背景**：[已实现] Canvas 技术体验入口加载原型静态产物并已获真机验证；负责人要求不推倒现有成果。
- **决定**：保留该入口用于技术体验；正式智能画布作为 Shell 内新页面实现；apps/desktop 运行时不依赖原型源码（构建时产物隔离维持）。
- **代价**：两套画布入口并存，需在 UI 上明确标识（原型已有标识）。
- **回退**：负责人可决定何时下线技术体验入口。

---

## V1.1 新增决策记录（对应 ChatGPT 审核 P0/P1）

### ADR-V1.1-001：业务能力统一复用底层系统（P0-1）

- **状态**：Accepted
- **背景**：需纳入 AI 图片/视频/试穿/电商主图/详情页/Agent 专业创作等，不能各自建模型渠道/素材/任务系统。
- **决定**：所有业务能力通过 `CreationCommandRegistry` 注册命令，统一复用 Asset/Model/Channel/Task/ResultAsset/Chain；新能力只加命令定义+能力声明+结果模板，不改底层。
- **代价**：命令抽象需设计好。
- **回退**：无（原则性约束）。

### ADR-V1.1-002：一任务多结果，结果独立成链（P0-2）

- **状态**：Accepted
- **背景**：V1 的 `Task 1—1 ResultAsset` 与批量/多候选生成冲突。
- **决定**：改为 `Task 1—N ResultAsset`，每结果独立 Asset ID/状态/预览/比较/删除/释放/继续创作；支持部分成功。
- **V1.1.1 修正**："成功结果各自建 ChainNode"表述**废弃**——统一为 `Task 1—1 ChainNode`、`ChainNode 1—N ResultAsset`。从单个结果继续创作时新建另一个 Task + ChainNode（分支在 ChainNode 层）。见 ADR-V1.1.1-001。
- **代价**：状态与关系复杂度增加。
- **回退**：无（结构性修正）。

### ADR-V1.1-003：模型分类与渠道价格解耦（P0-3）

- **状态**：Accepted
- **背景**：模型免费/付费分池不等于渠道实际收费，同模型不同渠道价格不同。
- **决定**：新增 `ChannelPricing(modelId, channelId, source, updatedAt, trustStatus)`；模型分池仅展示分类，实际收费以渠道为准；预估/实际费用分别记录；价格来源与可信状态必展示。
- **代价**：元数据维护成本；数据 [待核实]。
- **回退**：负责人明确数据来源后细化。

### ADR-V1.1-004：请求阶段化 + 收费未知不重发（P0-4）

- **状态**：Accepted（U11 幂等与任务查询能力仍待核实）
- **背景**：需防止重复收费；幂等/查询能力待核实。
- **决定**：请求阶段细分（提交前/中/已接收/返回/超时未知）；未知状态先对账不盲目重发；同渠道安全重试有条件；跨渠道需用户授权；部分成功仅重试失败结果；幂等支持 [待核实] 不假定。
- **代价**：失败恢复需用户参与。
- **回退**：无（原则性约束）。

### ADR-V1.1-005：Renderer 无执行权限，命令定义与执行分离（P0-5）

- **状态**：Accepted
- **背景**：需明确进程/权限边界，Renderer 不得持 Key 或绕过 IPC 调外部 API。
- **决定**：DB 写入只在 Repository；凭证只在 Main/受控 Utility 读；外部 API 只在 Utility 调；CreationCommandRegistry 在 Renderer 仅定义+校验，执行在 Main/Utility，IPC 二次校验。
- **代价**：IPC 契约更严格。
- **回退**：无（安全底线）。

### ADR-V1.1-006：中转站为逻辑渠道，路由待核实（P1-1）

- **状态**：Accepted（中转站协议与路由细节仍待核实，不表示已验证）
- **背景**：同模型多中转上游如何区分不明。
- **决定**：用户选具体逻辑渠道，统一 baseUrl；不假定自定义字段/模型 ID 可选上游；`relayRouteHint` 预留，协议确认后才定义。
- **代价**：协议未明前中转渠道能力受限。
- **回退**：负责人提供协议后修订。

### ADR-V1.1-007：Agent 推理模型与创作模型分离（P1-2）

- **状态**：Accepted
- **背景**：推理与创作模型角色不同，不得混用。
- **决定**：两类角色独立选择/授权/计费，模型角色字段区分；Agent 不更换任一已选；不把推理选择当创作选择。
- **代价**：配置项增加。
- **回退**：无（原则性约束）。

## V1.1.1 新增/修订决策记录（数据关系与状态机一致性）

### ADR-V1.1.1-001：Task / ChainNode / ResultAsset 统一 1:1:N（P0-1）

- **状态**：Accepted
- **背景**：V1.1 同时存在"每个成功结果各自建 ChainNode"与"一个 ChainNode 产生多个结果"的冲突表述。
- **决定**：一次创作步骤 = 一个 Task = 一个 ChainNode（1:1）；该 Task 产出 N 个 ResultAsset，ChainNode 关联这 N 个结果（1—N）。每个 ResultAsset 对应一个 Asset。从单个结果继续创作 → 新建另一 Task + ChainNode（parent 指向原 ChainNode）形成分支；失败/取消结果留审计记录但不生成成功分支。
- **代价**：分支在 ChainNode 层表达，ResultAsset 不再有自己的链节点。
- **回退**：无（一致性修正）。

### ADR-V1.1.1-002：Model N—N Channel（P0-2）

- **状态**：Accepted
- **背景**：V1.1 仅写"一个模型 N 个渠道"，未明确 Channel 也可服务多个 Model。
- **决定**：全系统统一 `Model N—N Channel`，由 `ModelChannelAvailability` 维护；ChannelSelection 固化具体任务的 modelId+channelId；ChannelPricing 以 (modelId, channelId) 联合识别。
- **代价**：Availability 表维护成本。
- **回退**：无（一致性修正）。

### ADR-V1.1.1-003：CanvasNode 以 Asset ID 引用，ResultAsset ID 仅追溯（P0-3）

- **状态**：Accepted
- **背景**：Canvas / Asset / ResultAsset 字段表述不一致。
- **决定**：Asset 是素材实体；ResultAsset 是任务生成结果记录；CanvasNode 是画布展示节点，以 Asset ID 引用素材，生成结果可额外保留 ResultAsset ID 用于追溯。删除 CanvasNode 不删 Asset；删除 ResultAsset 不得删除仍被引用的 Asset 文件（引用计数）。
- **代价**：追溯字段非必需，需 UI 区分。
- **回退**：无（一致性修正）。

### ADR-V1.1.1-004：RequestAttempt 独立实体与三层状态（P0-4）

- **状态**：Accepted
- **背景**：Task 状态、结果状态、单次请求状态混在一起，无法精确处理重试与费用未知。
- **决定**：新增 `RequestAttempt`（attemptId/taskId/resultId/modelId/channelId/requestStage/idempotencyKey?/时间/providerTaskId?/errorCode/costStatus/actualCost?）；Task 管整体、ResultAsset 管单结果、RequestAttempt 管单次请求；重试可追溯原请求。部分成功重试采用**在原 Task 下新建 Attempt**（保持 Task/ChainNode 1:1 与血缘稳定），成功结果不重生成；改变创作意图才新建 Task+ChainNode。取消时已成功结果必须保留。
- **代价**：Attempt 记录增多；费用状态字段 [待核实]。
- **回退**：负责人可裁决部分成功重试改为新 Task，届时调整 ChainNode 策略。

## V1.1.2 新增决策记录（最后两项数据关系一致性）

### ADR-V1.1.2-001：Task 1—N ChannelSelection，RequestAttempt 关联具体选择（P0-1）

- **状态**：Accepted
- **背景**：V1.1.1 中 `Task 1—1 ChannelSelection` 与"跨渠道重试在原 Task 下新增 ChannelSelection"矛盾。
- **决定**：一个 Task 可保留多条 ChannelSelection（初始 + 用户授权后的后续选择，全部保留不覆盖）；每次 RequestAttempt 通过 `selectionId` 明确关联本次使用的一条；跨渠道切换必须用户明确授权并记录 authorizationId/authorizedBy/authorizedAt；同渠道重试沿用原选择，跨渠道重试用新选择；**Task 1—1 ChainNode 不变**。
- **代价**：选择记录增多，需 UI 展示历史选择。
- **回退**：无（一致性修正）。

### ADR-V1.1.2-002：失败重试生成新 ResultAsset ID，历史不覆盖（P0-2）

- **状态**：Accepted
- **背景**：V1.1.1 "新 ResultAsset 或更新状态"表述含糊，重试结果身份不明确。
- **决定**：每次实际请求建独立 RequestAttempt；已成功 ResultAsset 不重新生成；失败历史 ResultAsset 保留不覆盖；重试成功使用**新 ResultAsset ID**，仍归属原 Task + 原 ChainNode；Attempt 以 `retryOf`（原失败 resultId）+ `newResultId`（新成功 ID）串联；ChainNode 1—N ResultAsset 与 Task 1—1 ChainNode 不变。
- **代价**：失败与成功结果并存于 ChainNode，UI 需区分状态。
- **回退**：无（一致性修正）。

## V1.1.3 新增决策记录（Task 与 RequestAttempt 最终关系）

### ADR-V1.1.3-001：Task 无单数字段，ChannelSelection 历史为唯一来源（P0-1）

- **状态**：Accepted
- **背景**：V1.1.2 数据关系为 Task 1—N ChannelSelection，但 §6A 的 Task 结构示例仍保留单数 `channelSelection(锁定)` 字段。
- **决定**：Task 通过 taskId 关联 1—N 条 ChannelSelection；删除/废弃 Task 上的单数 channelSelection 字段；每条 ChannelSelection 保留独立 selectionId；每个 RequestAttempt 通过 selectionId 关联实际使用的选择；初始与后续授权选择均保留不覆盖。若保留当前选择快照，仅作展示、非历史关系唯一来源。
- **代价**：展示快照需明确标注，避免误用。
- **回退**：无（一致性修正）。

### ADR-V1.1.3-002：RequestAttempt 0—N ResultAsset，经关联实体表达（P0-2）

- **状态**：Accepted
- **背景**：一个 Task 产生 N 个 ResultAsset，但一次 RequestAttempt 可能返回多个结果，V1.1.2 数据结构未完整表达。
- **决定**：引入 `RequestAttemptResult` 关联实体（attemptId FK、resultId FK、relation=generated/retry_target/retry_result、createdAt；主键 attemptId+resultId+relation 或加 lineNo）；基数 `RequestAttempt 0—N ResultAsset`、`ResultAsset 1—N RequestAttempt`。初始批量、部分成功、失败重试均以此表达；重试成功用新 ResultAsset ID，归属原 Task + 原 ChainNode；已成功结果不重生成；每次 Attempt 保留费用/渠道/状态/审计。Task 1—1 ChainNode、ChainNode 1—N ResultAsset 不变。
- **代价**：多一张关联表；UI 需区分 generated/retry_result 状态。
- **回退**：无（一致性修正）。

## 附录 A：负责人已确认产品决策（不可修改，16 条）

1. Windows 桌面 AI 创作与生产力平台。
2. 智能无限画布是核心创作入口，不是普通流程图软件。
3. 自由画布为主，不强制节点连接。
4. 快捷工具栏、右键菜单、固定创作面板共享创作能力。
5. 图片、视频、文字、参考素材纳入创作体系。
6. 图片和视频均支持结果预览、比较、删除、释放到画布、继续创作。
7. 创作连续性：原图继续创作、自由组合素材、完整创作链保存。
8. 模型菜单与渠道菜单分开。
9. 一个模型可有 N 个渠道，客户自主选择。
10. 免费与付费模型明确分池。
11. 官方 API 直接接入。
12. 非官方聚合渠道统一走 `https://api.jingyin.online/`。
13. 用户选哪个渠道就实际调用哪个渠道，禁止静默切换。
14. Agent 不得绕过用户的模型与渠道选择。
15. 优先复用成熟开源项目，不重新开发成熟底层能力。
16. 不推倒现有 JY-OS 重做。

**自查：** 上述 16 条在本 V1 各文档中均有对应落点（见交付报告自查表），无擅自修改。

---

**状态：负责人已逐条裁决并接受全部 26 条 ADR（Accepted），作为 V1.1.3 架构设计基线。各条保留的限定说明（协议待核实 / 实施阶段验证 / D5 下线决定 / 安装包未验证）继续有效。**
