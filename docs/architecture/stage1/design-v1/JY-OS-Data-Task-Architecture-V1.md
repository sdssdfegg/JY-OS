# JY-OS 数据、存储、任务系统与模块边界 V1

- 版本：V1（DESIGN ONLY）
- 基线：`feat/ui-04-desktop-experience-01` @ `1345d0045896fd8ae5fff76d5da57e2a25aa2f3f`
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

### 5. 数据关系（[建议]）

```
Workspace 1—N Project
Project 1—N CanvasDocument ; 1—N Asset ; 1—N CreationChain ; 1—N Task
CanvasDocument 1—N CanvasNode ; CanvasNode 0—N Edge（来源引用）
CanvasNode *—1 Asset（引用） / 1—1 ChainNode（结果）
CreationChain 1—N ChainNode ; ChainNode N—N ChainNode（parent 血缘，可分支）
ChainNode 1—1 Task ; 1—1 ChannelSelection ; *—N Asset（输入）
Asset 1—N 引用（跨项目，hash 去重）
Task 1—N TaskEvent ; 1—1 ResultAsset
```

### 6. 任务状态机（[现有文档] + [建议]）

```
queued → running → succeeded
running → failed → queued（用户手动重试，同渠道）
running → cancelled
running → unknown → reconcile_required → succeeded/failed/queued
running → retry_wait → queued（同渠道，指数退避，有上限）
```

- 字段：taskId、type、status、inputSnapshot、outputAssetRef、progress、retryCount、costEstimate、actualCost、channelSelection、timestamps、errorCode。
- **收费安全**（[现有文档] 总设计书 §7.4）：请求可能已到达供应商但无响应 → 标 `unknown/reconcile_required`，**先查任务状态，禁止盲目自动重发收费任务**。
- 重试 scope：同渠道重试（默认）vs 跨渠道切换（用户明确授权，见 Model-Channel 文档）。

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
