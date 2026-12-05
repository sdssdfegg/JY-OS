# JY-OS Agent、Skill、MCP 与 AI 调度架构 V1

- 版本：**V1.1.3（Task 与 RequestAttempt 最终数据关系修订，DESIGN ONLY）** — 修订见 `JY-OS-Architecture-Design-V1.1.3-Review-Changes.md`
- 历史交付：V1 `0a24bb4`、V1.1 `f742cd5`、V1.1.1 `63512c0`、V1.1.2 `b3a5d42`（均保留不覆盖）
- 数据关系口径：全系统以 `JY-OS-Data-Task-Architecture-V1.md` §5 / §5A 为唯一权威（P0-1~P0-4）
- 基线：`feat/ui-04-desktop-experience-01` @ `1345d0045896fd8ae5fff76d5da57e2a25aa2f3f`
- 证据标记：[负责人决策] / [现有文档] / [建议] / [待核实]
- 关联：Product / Model-Channel / Data-Task / Security-Cost 文档

---

## 0. 定位（[负责人决策] 14 + 任务书专题 7）

- **Agent**：服从用户创作目标的执行内核，可按计划调用工具/任务，但**不得绕过用户选择的模型与渠道**。
- **Skill**：可复用的专业方法（文本定义 + 输入输出 schema），通过显式授权的工具执行，不自动获得系统权限。
- **MCP**：外部工具接入机制，进程隔离、按工具授权、调用可审计，**不成为绕过权限的后门**。
- 用户可以管理独立 AI 对话：删除、重启、继续；重要操作与调用结果可追踪。

[现有文档] 总设计书 §9 已给出有状态、可恢复的单 Agent 执行内核与 Tool Registry 思路——本 V1 继承并补强"服从用户模型渠道选择"约束。

---

## 1. Agent 服从用户选择的机制（核心，[负责人决策] 14）

```
用户目标 → Agent 计划 → 需要生成时：
   ├─ 读取当前任务/画布上下文中的 selectedModelId / selectedChannelId（用户已选）
   ├─ 用该选择创建 Task（ChannelSelection.locked=true）
   └─ 提交 Task Engine → Provider/Adapter
       
   ✗ Agent 不得：自行调用 switchChannel / 修改 channelId / 选择"更便宜的渠道"
   ✓ Agent 可以：若判断当前渠道不支持所需能力 → 停止并建议用户更换（回到用户确认）
```

实现约束（[建议]）：
- Agent Runtime 只拿到**只读**的 Model/Channel 选择视图；`switchChannel` 等变更 API 不暴露给 Agent 工具集。
- 每次 Agent 发起的任务记录 `selectedBy: agent` + 继承的 `channelId`；审计可核对是否与用户选择一致（见 Security-Cost 文档）。
- 违反一致性的执行视为缺陷，纳入验收用例。

---

### 1A. Agent 推理模型 vs 创作模型（V1.1 新增，P1-2）

**两类模型角色必须分开设计，不得混用或隐式切换。**

| 角色 | 用途 | 谁选择 | 渠道授权 | 费用记录 |
|---|---|---|---|---|
| **Agent 推理模型** | Agent 理解目标、生成计划、推理决策 | 用户在 Agent 设置中明确选择 | 该推理模型的渠道需用户明确授权 | 推理费用计入会话/任务（见 Security-Cost §9B） |
| **创作模型**（图片/视频） | 实际生成图片/视频结果 | 用户在创作面板中明确选择 | 创作渠道锁定，Agent 不得改（决策 14） | 创作费用计入 Task/ResultAsset |

**硬性约束（[建议]）：**
1. **Agent 不得自行更换用户已选的模型或渠道**——既包括创作模型（已有约束），也包括推理模型本身。
2. 若推理模型与创作模型分别配置，二者是**独立的选择项**，各自有独立的 ChannelSelection 与费用记录；**不得把推理模型选择当成创作模型选择**。
3. 推理模型调用走同一 Model/Channel/Provider 体系（不另建一套），但模型角色字段区分（`modelRole: reasoning|creation`），UI 分区展示。
4. 跨角色费用分池统计，用户可分别核对推理费用与创作费用。
5. [待核实] 推理模型的渠道来源、定价、是否可与创作渠道共用凭证——不编造。

**与决策的关系：** 落实决策 13（用户选哪个调哪个）、14（Agent 不绕过），并补强负责人 P1-2 要求（推理与创作分离）。

## 2. Agent 执行内核（[现有文档] + [建议]）

- 有状态、可恢复的步骤状态机：接收目标 → 读上下文 → 生成计划 → 高风险动作申请批准 → 调已授权工具 → 校验结果 → 更新任务/画布 → 结束（成功/失败/暂停/预算上限）。
- 限制：最大步骤数、最大时长、最大 Token/金额预算、工具调用次数、循环检测、可取消。
- 每步记录计划、工具、参数摘要、结果、错误 → Agent 运行记录（可追踪）。
- Agent 结果以标准 Asset/Task/ChainNode 形式进入数据层（见 Data-Task/Creative-Continuity），可释放到画布。

---

## 3. Tool Registry（[现有文档] + [建议]）

工具声明：ID/名称/版本/说明、输入输出 JSON Schema、所需权限、是否产生费用或外部副作用、是否需要逐次确认、超时/取消方式、执行位置（Main/Utility Process/MCP）。
- Agent 只能调用注册表中**已授权**工具；不允许拼接任意 Shell 命令。
- 工具按风险分级：只读（低）→ 本地写入工作区（中，需确认）→ 外部副作用/付费（高，逐次确认）。

---

## 4. Skill（[建议]）

- 一个 Skill 一个目录：`skill.yaml`（元数据/权限/版本）、`SKILL.md`（方法说明）、`input.schema.json`、`output.schema.json`、`examples/`、`tests/`（[现有文档] 结构）。
- Skill 描述"怎么做"（如电商详情页流程），要实现动作必须通过 Tool Registry 的已授权工具；**纯文本 Skill 不自动获得系统权限**。
- Skill 可被调用为 Agent 计划的一步，但其内部每个生成动作仍走用户 Model/Channel 选择（决策 14）。

---

## 5. MCP Gateway（[现有文档] + [建议]）

- MCP Server 默认不信任：安装/首次连接展示来源、工具列表、权限；读文件/发数据/网络/命令分别声明权限。
- 高风险或外部副作用调用逐次确认（**JY-OS 自主更严格策略**，[现有文档] 已纠正"规范并未要求所有调用逐次同意"的事实）。
- 工具描述与返回内容视为**不可信数据**，不能当系统指令（防提示注入）。
- MCP 在 Utility Process 或隔离子进程运行，**不加载进 Main Process**。
- 用户可随时禁用 Server、撤销权限、查看调用记录。
- [待核实] 真实 MCP Server 接入协议版本与沙箱实现细节（本设计不接入真实服务）。

---

## 6. 独立 AI 对话管理（[负责人决策] 任务书专题 7）

- 用户可以开启与 Agent 的独立对话（与画布创作流并行）。
- 对话可**删除、重启（清空执行态保留配置）、继续（从历史恢复）**。
- 每条对话保存：目标、计划、工具调用摘要、结果引用、使用的模型/渠道、费用、时间戳。
- 对话产生的素材/结果进入统一 Asset/Task/Chain 数据层，可在画布中引用（[建议]）。

---

## 7. 调度与任务关系（[建议]）

```
Agent 计划 → Tool 调用（受权限）
   ├─ 创作类工具 → CreationCommand → Task Engine（用用户选的 Model/Channel）
   ├─ 文件/资产类工具 → Asset Manager
   └─ MCP 工具 → MCP Gateway（隔离）
Task Engine 统一并发/队列/取消/费用（见 Data-Task 文档）
```

Agent **不直接**持有 Provider、不直接访问 SQLite、不直接控制窗口。

---

## 8. 安全与审计（[建议]，呼应 Security-Cost 文档）

- 所有 Agent 工具调用写入审计记录（who/what/when/参数摘要/结果/是否用户确认）。
- Agent 因能力不足建议换渠道时，UI 明确提示"需要用户确认"，不自动执行。
- 密钥不进入 Agent 上下文；Provider 凭证由 Main/受控进程读取（见 Security-Cost 文档）。

---

## 9. 待核实事项

1. Agent 使用的模型（若与创作模型不同）是否也受用户 Model/Channel 选择约束？建议统一约束，待负责人确认。
2. Skill 包的分发/签名机制（V1.x 后置）。
3. 真实 MCP Server 的接入与沙箱强度（[待核实]，不接入）。
4. 对话历史持久化与画布创作的上下文共享边界（建议共享 Asset/Task 引用，不共享全部对话内容）。

---

**状态：设计完成（DESIGN ONLY）。**
