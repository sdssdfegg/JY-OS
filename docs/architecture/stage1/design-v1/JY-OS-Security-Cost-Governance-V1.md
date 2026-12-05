# JY-OS 安全、费用与渠道治理 V1

- 版本：**V1.1.3（Task 与 RequestAttempt 最终数据关系修订，DESIGN ONLY）** — 修订见 `JY-OS-Architecture-Design-V1.1.3-Review-Changes.md`
- 基线：`feat/ui-04-desktop-experience-01` @ `1345d0045896fd8ae5fff76d5da57e2a25aa2f3f`
- 历史交付：V1 `0a24bb4`、V1.1 `f742cd5`、V1.1.1 `63512c0`、V1.1.2 `b3a5d42`（均保留不覆盖）
- 数据关系口径：全系统以 `JY-OS-Data-Task-Architecture-V1.md` §5 / §5A 为唯一权威（P0-1~P0-4）
- 证据标记：[负责人决策] / [已实现] / [现有文档] / [建议] / [待核实]
- 关联：Model-Channel / Data-Task / Agent-Skill-MCP / Technology-Selection 文档

> 硬性规则：设计文档、源码、日志中**不得出现真实密钥、Token、密码**。本文档所有凭证字段均为抽象引用。

---

## 0. 安全基线（[已实现] + [现有文档]）

[已实现] 正式 app 已具备：contextIsolation=true、sandbox=true、nodeIntegration=false、webSecurity=true、严格 CSP、IPC 白名单（仅 Ping + 打开 Canvas 窗口）、sender/frame 校验、导航/新窗口默认拒绝、Canvas 窗口无 preload、产物目录 URL 白名单。本设计**不降低**任何安全配置。

[现有文档] 总设计书 §11 / AGENTS.md §5：日志脱敏、最小权限、外部输入不可信、safeStorage **异步 API**（Electron 46 移除同步 API）。

---

## 1. API Key 安全存储（[现有文档] + [建议]）

- Windows 凭证：Electron `safeStorage` **异步 API**（`isAsyncEncryptionAvailable`/`encryptStringAsync`/`decryptStringAsync`），底层 DPAPI，保护范围"同机其他用户"，**不防同用户下已获执行权限的程序**（[现有文档] 已核实事实）。
- 凭证只在 Main / 受控 Utility Process 读取；Renderer 只拿到脱敏状态（"已配置/连接失败"），**不返回完整 Key**。
- 数据库只存**凭证引用**（如安全存储键名），不存明文；导出工作区默认不含凭证。
- 官方 API 凭证与静音中转站凭证**分别存储**（不同 Channel 的 authRef）。
- [待核实] DPAPI 在域环境/漫游配置下的可用性，降级方案（提示用户，不明文存储）。

### 1A. Electron 进程与安全边界（V1.1 新增，P0-5）

**完整进程架构图：**

```
┌─────────────────────────────────────────────────────────────┐
│ Renderer（沙箱，nodeIntegration=false）                        │
│   工作台 UI · 画布 UI · 创作面板 · 任务/结果卡片 · Agent UI    │
│   ✗ 不持有 API Key · ✗ 不直接调外部模型 API · ✗ 不直接操作 SQLite │
│   CreationCommandRegistry：命令定义 + 参数校验（声明层）        │
└───────────────────────┬─────────────────────────────────────┘
                        │ 受控 IPC Gateway（白名单 channel + Zod 校验 + sender 校验）[已实现]
┌───────────────────────▼─────────────────────────────────────┐
│ Main Process                                                  │
│   IPC Gateway · 窗口/生命周期 · 凭证读取（safeStorage 异步）    │
│   Command 执行调度 · 任务分发                                  │
└───────┬───────────────────────────────┬─────────────────────┘
        │                               │
┌───────▼─────────────┐        ┌────────▼────────────────────┐
│ Domain Service      │        │ Utility Process（隔离）       │
│  Canvas/Task/Asset/ │        │  图片/视频处理 · 长任务        │
│  Model/Channel/     │        │  外部 API 调用（Provider/     │
│  CreationCommand    │        │  Adapter）· MCP Server        │
│  执行逻辑           │        │  ✗ 不控制 UI                  │
└───────┬─────────────┘        └────────┬─────────────────────┘
        │ Repository 接口                 │
┌───────▼──────────────────────┐         │
│ Storage                      │         │
│  Repository（唯一 DB 写入者） │         │
│  SQLite（WAL，单写者）        │         │
│  文件系统（assets/logs）      │         │
└──────────────────────────────┘         │
                                         │
┌────────────────────────────────────────▼────────────────────┐
│ 外部服务：官方 API 直连 / 静音中转站 api.jingyin.online/       │
│ API Key 由 Main/Utility 从安全存储读取，不进入 Renderer        │
└─────────────────────────────────────────────────────────────┘
```

**权限归属表（[建议] 强制）：**

| 操作 | Renderer | Main | Utility Process | Domain/Repository |
|---|---|---|---|---|
| 数据库写入 | ✗ | ✗（经 Repository） | ✗（经 Repository） | ✓（Repository 是唯一写入者） |
| 数据库读取 | ✗（经 IPC） | ✓（经 Repository） | ✓（任务相关，经 Repository） | ✓ |
| 读取凭证（API Key） | ✗ | ✓（safeStorage 异步） | ✓（受控：仅任务所需 Channel 的 authRef） | ✗ |
| 调用外部模型 API | ✗（禁止绕过 IPC） | 调度 | ✓（Provider/Adapter 在此执行） | ✗ |
| 定义创作命令 | ✓（命令定义 + 参数校验，声明层） | — | — | ✓（执行逻辑） |
| 执行创作命令 | ✗（须经 IPC 提交） | ✓（调度） | ✓（实际执行） | ✓ |

**CreationCommandRegistry 权限分离（P0-5 明确要求）：**
- **命令定义**：在 Renderer 注册（命令 ID/标签/图标/参数 schema/适用条件）——纯声明，无执行权限。
- **参数验证**：Renderer 用 schema 做即时校验（体验），Main/IPC Gateway 用 Zod **再校验一次**（安全，不信任 Renderer）。
- **实际执行权限**：只在 Main/Utility Process 侧；Renderer 提交的是"执行命令请求 + 参数"，经白名单 IPC 进入 Domain Service → Task Engine → Provider/Adapter。
- Renderer 不能因为持有命令定义就获得调用外部 API 或读取凭证的能力。

**约束（[建议]）：** 不降低 [已实现] 的 contextIsolation/sandbox/CSP/白名单 IPC；新增 channel 仍需 sender 校验与参数 Schema；Utility Process 崩溃不影响主 UI（[现有文档] 原则）。

---

## 2. 日志脱敏（[已实现] 基线 + [建议] 扩展）

- 必脱敏：Authorization、Cookie、API Key、用户隐私、提示词内容（默认不上传）、本地绝对路径中的敏感段。
- 日志默认本地、轮转、限体积；诊断包用户主动导出且导出前展示内容。
- 渠道调用日志：记录 channelId/modelId/任务状态/耗时/费用，**不记录完整请求体与凭证**。
- 崩溃报告与遥测必须有清晰开关（[现有文档]）。

---

## 3. 官方与非官方渠道标识（[负责人决策] 11/12）

- 渠道数据含 `type: official|relay`（见 Model-Channel 文档）；UI 明确 `[官方]` / `[静音中转站]` 分组。
- 官方 API 直连；所有非官方聚合渠道统一 `https://api.jingyin.online/`（[负责人决策] 12），不为每个上游生成独立用户配置项。
- 选择记录 `ChannelSelection.locked=true`（每条选择自身不可覆盖），调用链只读；**禁止静默切换**（[负责人决策] 13）。V1.1.2：一个 Task 可保留多条 ChannelSelection（初始 + 用户授权后的后续选择），全部保留不覆盖。

---

## 4. 跨渠道切换的授权（[负责人决策] 13 + 任务书专题 8）

| 场景 | 行为 | 授权 |
|---|---|---|
| 同渠道重试（网络抖动/限流） | `retry(same-channel)`，遵守收费安全规则 | 不需要（但计数受限） |
| 失败后改用其他渠道 | `switchChannel(targetId)` | **必须用户明确确认** + 记录 `authorizedBy=user` |
| Agent 建议换渠道 | 仅建议，停止执行 | 用户到 UI 手动确认 |
| 任务创建后渠道变更 | 不允许直接改/静默改；**在原 Task 下新增一条 ChannelSelection**（记录授权信息）+ 新 RequestAttempt 关联该选择；原选择保留 | 用户显式操作 + 授权记录（V1.1.2） |

审计：每次任务记录 `selectedChannelId` 与 `actualChannelId`；不一致且无授权记录 = 违规（验收用例）。

---

## 5. 费用估算与记录（[负责人决策] 10 + [现有文档] §7.4）

- 渠道元数据含价格/速度/质量/稳定性（[待核实] 数据来源）；创作面板在发起任务前展示**费用预览**（可得时）。
- 每个任务记录：供应商/模型/渠道、输入输出规模（可得时）、预估费用、供应商返回费用（可得时）、发起人（user/agent）、时间、项目、状态、重试次数、是否已发生外部请求。
- 配额与预算：单次任务限额、批量上限、Agent 最大步骤/预算（[现有文档]）。
- 免费/付费模型分池（[负责人决策] 10）：展示分区 + 治理策略（付费前提示）。

---

## 6. 任务失败后的费用处理（[现有文档] + [建议]）

- 请求可能已到达供应商但客户端无响应 → 标 `unknown`/`reconcile_required`；**优先查询真实任务状态**（Provider 的 `getTaskStatus`）。
- 供应商无查询能力 → 提示用户确认后再发起，不自动重发收费任务。
- 重试采用指数退避 + 最大次数；对已收费或不确定状态不盲目重试。
- 费用争议记录：保留任务原始响应摘要（脱敏）供用户核对。

---

## 7. 中转站异常行为（[待核实] + [建议]）

已知事实仅：`https://api.jingyin.online/` 是统一入口（[负责人决策] 12）。以下为**建议行为**，具体协议待核实：

- 中转站超时/限流：同渠道有限重试 → 失败则提示，不自动切其他渠道（除非用户授权）。
- 中转站不可用：明确提示"静音中转站暂不可用"，列出可选官方渠道（若该模型有），由用户选择。
- 中转站返回的能力/价格元数据变化：标记渠道需要重新校验，不静默采用新数据。
- 不缓存中转站凭证到日志/崩溃报告。

---

## 8. 用户、项目与数据边界（[建议]）

- 本地优先：项目/素材默认本地；云端账号后置（[负责人决策] 1 + [现有文档]）。
- 用户可管理渠道凭证（添加/删除/查看脱敏状态），凭证变更不影响历史任务的记录（历史仍指向当时的 ChannelSelection）。
- 导出工作区默认不含凭证与完整 API 请求体。

---

### 9A. 请求阶段与费用安全补充（V1.1，P0-4）

详见 `JY-OS-Data-Task-Architecture-V1.md` §6B（请求阶段 + 重试费用安全）与 §6C（RequestAttempt 实体与三层状态）的完整设计。本章节强调安全侧约束：
- 请求阶段（提交前/提交中/服务商已接收/结果返回/超时未知）均记入请求日志，含幂等 key（如支持）、channelId、时间戳。
- **收费状态未知时禁止盲目重新提交**（[负责人] P0-4 硬性要求）；先经 Provider `getTaskStatus` 对账，无查询能力则提示用户确认。
- 同渠道安全重试仅在"明确未收费/未受理"时允许，**继续使用原 ChannelSelection**；跨渠道切换必须用户授权 + 在原 Task 下新增 ChannelSelection（带 authorizationId/authorizedBy/authorizedAt），新 RequestAttempt 关联该新选择。
- **V1.1.3 重试身份安全（最终）**：失败历史 ResultAsset 保留不覆盖；重试成功使用新 ResultAsset ID（仍归属原 Task + 原 ChainNode）；**一次 RequestAttempt 可产生 0—N 个 ResultAsset，经 RequestAttemptResult 关联实体（generation/retry_target/retry_result）表达，每个结果可反查产生它的 Attempt**；已成功结果绝不重新生成，避免重复收费。每次 Attempt 保留费用（costStatus/actualCost）、渠道（selectionId）、状态（requestStage）与审计记录。
- 多结果任务部分成功后，仅重试失败/取消的 ResultAsset，且保留原失败记录供审计。
- [待核实] 真实服务商的幂等支持与任务查询能力——不假定支持。

### 9B. Agent 推理模型费用（V1.1，P1-2）

- Agent 推理模型与图片/视频创作模型是**不同模型角色**（见 Agent-Skill-MCP 文档 P1-2 修订），分别配置、分别授权、分别计费。
- 推理模型的渠道选择也需用户明确（若与创作模型分开配置），并记录 ChannelSelection；**不得把推理模型选择当成创作模型选择，不得隐式切换**。
- 推理调用费用计入任务/会话费用记录（谁触发、哪个模型/渠道、实际费用），可审计。
- [建议] Agent 推理费用与创作费用分池统计，便于用户核对。

## 10. 待核实事项

1. 中转站协议、鉴权、费用返回格式（见 Model-Channel/Open-Issues）。
2. 渠道价格/速度/质量/稳定性元数据的权威来源。
3. 免费/付费分池的判定数据由谁维护（官方目录/中转站/用户自定义）。
4. 诊断包与崩溃上报的内容边界与用户同意流程。

---

**状态：设计完成（DESIGN ONLY）。**
