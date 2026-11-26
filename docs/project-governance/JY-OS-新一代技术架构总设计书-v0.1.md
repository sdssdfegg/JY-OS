# JY-OS 新一代技术架构总设计书

**文档版本：** v0.1（架构基线提案）  
**制定日期：** 2026-11-25  
**产品形态：** Windows 桌面软件  
**项目策略：** 全新独立项目；JY-Canvas 只作为业务经验和能力参考，不直接迁移旧工程代码  
**核心目标：** 构建本地优先、模块化、可扩展、低额外运营成本的 AI 创作与智能工作平台。

---

## 0. 架构决策摘要

本方案建议先采用以下技术基线：

| 领域 | 建议方案 | 决策理由 |
|---|---|---|
| 桌面容器 | Electron 45 稳定线 | React/TypeScript 生态成熟；主进程、渲染进程和 Utility Process 有明确隔离；适合以 AI 编程工具为主要开发协作者的团队 |
| 前端 | React + TypeScript + Vite | 团队熟悉度高，界面组件和工程工具丰富 |
| 工程构建 | Electron Forge 8 + Vite 插件 | Forge 8 已将 Vite 插件提升为稳定支持；统一打包、签名和安装流程 |
| UI 状态 | Zustand，按业务域拆分 Store | 轻量，避免建立一个全局巨型状态树 |
| 节点画布 | 第一阶段用 `@xyflow/react` 做验证型 MVP；通过 Canvas Adapter 隔离 | 快速获得节点、连线、拖动和缩放能力；先用真实负载测量，再决定是否把高密度渲染切换到 PixiJS |
| 后端形态 | 模块化单体（Modular Monolith） | 代码边界清楚，但初期仍以一个桌面应用交付，避免微服务部署负担 |
| 本地数据 | SQLite + 本地文件资产目录 | 不需要初期购买数据库服务器；元数据与大文件分开存储 |
| 任务运行 | SQLite 持久化任务队列 + Electron Utility Process | 任务可恢复；生成、下载、缩略图处理不阻塞界面；初期不需要 Redis |
| 模型接入 | Provider Adapter / Model Capability Registry | 统一聊天、图片、编辑、视频模型的调用协议，差异留在适配器中 |
| Agent | 有状态、可恢复的单 Agent 执行内核 | 先保证可控、可追踪和可测试，不一开始做多 Agent 群体自治 |
| 工具扩展 | 内置工具 → Skills → MCP → 受控 App 插件 | 按风险逐级开放，不允许插件直接获得桌面主进程权限 |
| 云服务 | 第一阶段不强制依赖 | 后续按需增加账号、授权、额度、云备份和团队协作 |

### 最重要的五条架构原则

1. **本地优先（Local-first）：** 单机创建、编辑、保存和组织项目，不要求先登录云端。
2. **模块化单体（Modular Monolith）：** 模块独立、接口明确，初期不拆微服务。
3. **UI 与任务分离：** 任何需要等待网络、处理大文件或运行模型任务的工作，都不能阻塞画布主交互。
4. **数据与渲染分离：** 画布数据模型不能绑定某一个 React 组件或某一个渲染引擎。
5. **可控扩展：** 模型、工具、Skills、MCP 和 App 都必须经过能力声明、权限检查、日志和预算控制。

---

# 第一部分：产品边界与目标

## 1.1 产品定位

JY-OS 是 Windows 桌面端的 AI 创作与智能工作平台。它不是单一图片生成器，也不是把多个网页工具简单放进一个窗口，而是通过一个统一工作台，把创作项目、无限画布、Agent、模型、工作流和应用组织起来。

建议首批业务能力：

- AI 无限画布：图片、提示词、素材、模型任务和输出结果节点。
- AI 图片创作：文生图、图生图、多参考图、局部编辑、遮罩编辑。
- 电商视觉应用：商品主图、详情页、营销海报、模特图、AI 换装。
- Agent 工作台：理解任务、拆解步骤、调用工具、执行任务、汇总结果。
- Skills：将专业流程封装成可复用的方法。
- MCP 工具连接：在用户授权下连接本地或外部工具。
- 视频创作：先作为模型能力和任务类型接入，不先做庞大的视频编辑器。
- 应用中心：统一入口和内部应用模块管理；初期不开放任意第三方代码安装。

## 1.2 第一阶段不做什么

为了控制开发复杂度，以下能力不进入第一个可用版本：

- 不做多人实时协作。
- 不做完整云端项目存储和跨设备同步。
- 不做第三方应用商店和任意代码插件市场。
- 不做 Kubernetes、微服务集群和多租户 SaaS 后台。
- 不自建 GPU 推理集群。
- 不做多个 Agent 自主协商的复杂 Agent 群体。
- 不把 ComfyUI 工作流执行器完整重写一遍；先通过适配器连接用户已有的 ComfyUI 或远端服务。

这些不是永久放弃，而是明确推迟到有用户需求、收入和运维能力时再做。

## 1.3 目标用户和运行假设

第一版目标是 Windows 10 22H2 / Windows 11 x64 桌面用户，优先适配 16GB 内存、SSD、主流四核及以上 CPU 的办公/创作电脑。更低配置设备可以启动和使用基础功能，但大型画布和批量媒体处理需要单独测量。

第一版的模型调用采用用户自行配置的模型服务地址和凭证，支持 OpenAI 兼容接口及明确支持的原生接口。JY-OS 不在安装包中写入任何固定中转站账号、密码或 API Key。

---

# 第二部分：总体系统架构

## 2.1 分层结构

```mermaid
flowchart TB
  subgraph UI[桌面工作台 - Renderer]
    SHELL[应用外壳 / 导航 / 设置]
    CANVAS[无限画布 UI]
    AGENTUI[Agent 工作台]
    APPS[图片 / 视频 / 电商应用]
  end

  subgraph CORE[核心业务层 - Modular Monolith]
    DOMAIN[领域模型与业务服务]
    PROVIDER[模型 Provider 与能力注册表]
    AGENT[Agent Runtime / Skills / MCP]
    TASK[任务调度与状态机]
    ASSET[素材与资产管理]
    PLUGIN[应用模块与插件接口]
  end

  subgraph RUNTIME[桌面运行层]
    MAIN[Electron Main / IPC Gateway]
    WORKER[Utility Processes / Worker]
    STORAGE[SQLite + 本地文件系统]
    SECRET[安全凭证存储]
  end

  subgraph EXTERNAL[外部服务]
    LLM[文本模型 API]
    IMAGE[图像模型 API]
    VIDEO[视频模型 API]
    MCP[MCP Servers / ComfyUI / 外部工具]
  end

  UI -->|窄接口 IPC| MAIN
  MAIN --> DOMAIN
  DOMAIN --> PROVIDER
  DOMAIN --> TASK
  DOMAIN --> ASSET
  DOMAIN --> AGENT
  DOMAIN --> PLUGIN
  TASK --> WORKER
  AGENT --> TASK
  TASK --> STORAGE
  ASSET --> STORAGE
  PROVIDER --> SECRET
  WORKER --> STORAGE
  PROVIDER --> LLM
  PROVIDER --> IMAGE
  PROVIDER --> VIDEO
  AGENT --> MCP
```

## 2.2 运行进程职责

| 进程 | 允许承担的工作 | 禁止承担的工作 |
|---|---|---|
| Electron Main | 应用生命周期、窗口管理、文件选择、IPC 权限校验、凭证访问、任务进程管理 | 不运行图片批处理、不直接承载 Agent 长循环、不放置全部业务逻辑 |
| Renderer | React 界面、画布交互、轻量展示逻辑、用户输入 | 不直接访问 Node 文件系统、不保存明文密钥、不执行任意 Shell 命令 |
| Preload | 暴露有限、类型化的桌面 API | 不暴露完整 `ipcRenderer`、`require` 或任意 Node API |
| Utility Process | 图片缩略图、文件扫描、下载、批量转换、Agent 工具执行等可能失败或耗时的任务 | 不直接控制 UI，不拥有超出任务需要的权限 |
| Worker Thread | 可并行的 CPU 计算，如数据转换、纯计算 | 不作为所有后台工作的默认容器；先评估线程与进程的适用性 |

Electron 官方将 Main、Renderer 和 Utility Process 作为不同职责的进程模型；Utility Process 可用于 CPU 密集、易崩溃或不可信服务。JY-OS 应利用这一点隔离任务，而不是把所有代码堆进 Main Process。

## 2.3 为什么第一版不使用微服务

JY-OS 第一版是一个 Windows 单机软件，模块之间通信频繁，且没有必要独立部署每个业务服务。微服务会额外引入服务发现、网络失败、部署、监控、认证、版本兼容和数据一致性问题。

因此先做模块化单体：

- 模块在代码层面独立。
- 模块之间通过明确接口调用。
- 数据访问统一经过 Repository。
- 长任务通过 Task Engine 调度。
- 以后确实需要云端能力时，只把适合云端的模块迁移为独立服务。

---

# 第三部分：技术栈与选型理由

## 3.1 桌面壳：Electron

**推荐采用 Electron 45 稳定线，开始项目时锁定经过验证的具体补丁版本。** 截至本文制定日，Electron 45.5.0 已在官方发布记录中出现；Electron 官方采用约八周主版本节奏，并说明支持最近三个稳定主版本。因此不能把版本永久锁死，必须建立定期安全升级流程。

选择 Electron 而不是第一版就采用 Tauri，主要考虑：

- JY-OS 的业务界面以 React/TypeScript 为主。
- 图片、视频、Agent、模型 API、插件等都有大量 Node/JavaScript 生态可用。
- 新项目的主要开发协作者可能是 AI 编程工具，单语言 TypeScript 能降低 Rust/TypeScript 双技术栈带来的维护门槛。
- Electron 有成熟的多进程、文件系统、凭证存储和 Windows 打包生态。

代价是安装包和基础内存占用通常高于更轻量的 WebView 容器。因此要用进程隔离、按需加载、资源释放和性能测试控制负载，而不是声称 Electron 天生轻量。

## 3.2 工程环境建议

| 工具 | 建议基线 |
|---|---|
| Electron | 45 稳定线，锁定确切补丁版本 |
| Node.js | 24 LTS 作为项目构建与兼容基线；Electron 自带 Node 版本以 Electron 实际运行时为准 |
| React | React 19 稳定线 |
| TypeScript | 当前稳定版，开启 `strict` |
| Vite | 与 Electron Forge 8 Vite 插件兼容的稳定版 |
| Electron Forge | 8.x 稳定线 |
| 包管理 | pnpm Workspaces |
| 代码规范 | ESLint + Prettier + TypeScript strict |
| 单元测试 | Vitest |
| 端到端测试 | Playwright；桌面启动流程在 Windows CI 中验证 |
| 自动化流水线 | GitHub Actions Windows Runner |

版本原则：不要在架构文档里永久固定每一个依赖的补丁号。每个阶段建立 lockfile，升级必须通过测试；生产版本不跟随 alpha、beta 或 nightly。

## 3.3 为什么第一版暂不选 Tauri

Tauri 2 是值得持续跟踪的技术，能利用系统 WebView2，应用体积和资源策略有吸引力。但其桌面原生层主要使用 Rust。对目前以 TypeScript 为主要开发语言、开发经验有限的项目，第一版同时引入 Rust 会增加 AI 生成代码后的理解、调试和维护成本。

因此先用 Electron 把产品架构和业务能力跑通。未来若性能测试证明 Electron 容器开销已成为真实瓶颈，再做 Tauri 技术验证，而不是在没有数据时提前迁移。

## 3.4 前端与状态管理

- React：组件化界面。
- TypeScript：所有业务接口和 IPC 契约强类型化。
- Vite：构建 Renderer、Main、Preload。
- Zustand：按领域拆分 UI Store，例如 `workspaceStore`、`canvasUiStore`、`agentUiStore`、`settingsStore`。
- TanStack Query：仅在确实需要处理远端 API 缓存、重试和请求状态时使用，不把本地画布状态塞进 Query Cache。
- Zod：对 IPC 输入、外部 API 响应、插件清单和工具参数做运行时验证。

禁止建立一个拥有所有节点、所有任务、全部素材和所有设置的全局巨型 Store。持久化业务数据和瞬时 UI 状态必须分开。

## 3.5 画布引擎选型

第一阶段建议先以 `@xyflow/react` 完成节点式画布 MVP，但在业务代码与画布库之间建立 `CanvasEngineAdapter` 接口。

选择它的原因：

- 已提供节点、连线、缩放、拖拽、选择等基础能力。
- MIT 许可，商业使用可行，但仍需保留许可声明。
- 可以较快验证用户工作流和节点交互，不必第一天就从零编写整个图形编辑器。

但不应把它认定为最终无限画布的永久底座。大量媒体缩略图、数百/上千可见对象、复杂自由排版的画布可能需要更专门的 GPU 渲染方案。

因此 Stage 0 必须做真实负载对比：

1. `@xyflow/react`：优先验证节点式流程图、连接关系和中等数量媒体节点。
2. PixiJS：验证高密度场景渲染、缩放和平移性能；PixiJS 官方文档当前推荐生产环境优先使用稳定的 WebGL/WebGL2 渲染器，WebGPU 仍需谨慎评估。
3. 只有在基准测试证明必要时，才使用“PixiJS 负责大场景绘制 + React 负责浮层和属性面板”的混合方案。

**架构要求：** Canvas Document、Node、Edge、Viewport、Selection、Undo/Redo 属于 JY-OS 自己的领域模型；不能直接把 React Flow 的内部对象当作数据库最终格式。这样未来换渲染器不会导致项目数据全部重写。

---

# 第四部分：模块边界

## 4.1 核心模块清单

| 模块 | 负责什么 | 不负责什么 |
|---|---|---|
| App Shell | 导航、窗口、主题、全局快捷键、通知 | 具体生成业务 |
| Workspace | 工作区、项目、目录、项目打开关闭 | 模型请求 |
| Canvas | 画布文档、节点、边、视口、撤销重做 | 直接调用模型 API |
| Asset Manager | 图片/视频/文件导入、元数据、缩略图、引用关系 | 决定生成提示词 |
| Provider Center | 模型供应商、模型能力、请求适配、成本字段 | UI 画布状态 |
| Task Engine | 排队、并发、取消、重试、恢复、进度事件 | 决定 Agent 业务目标 |
| Agent Runtime | 任务规划、工具选择、执行状态、结果汇总 | 绕过权限系统直接读写磁盘 |
| Skill Registry | Skill 安装、版本、输入输出定义、启用状态 | 任意执行未审核代码 |
| MCP Gateway | MCP 服务器连接、工具发现、权限和调用 | 自动信任外部工具 |
| App Module Host | 注册内置应用、应用路由、功能权限 | 直接加载任意远程 JS |
| Settings & Security | 配置、凭证、权限、日志脱敏 | 保存明文凭证 |
| Diagnostics | 日志、性能指标、崩溃信息、导出诊断包 | 默认上传用户作品内容 |

## 4.2 依赖方向

```mermaid
flowchart LR
  APP[应用模块] --> DOMAIN[领域服务]
  CANVASUI[画布 UI] --> CANVASDOMAIN[画布领域模型]
  AGENTUI[Agent UI] --> AGENTCORE[Agent Runtime]
  AGENTCORE --> TOOL[Tool Registry]
  AGENTCORE --> TASK[Task Engine]
  DOMAIN --> REPO[Repository Interfaces]
  REPO --> DB[SQLite / File Storage]
  TASK --> PROVIDER[Provider Adapters]
  PROVIDER --> HTTP[External APIs]
```

约束：

- UI 不直接操作 SQLite。
- UI 不直接调用模型供应商 API。
- Provider 不允许导入 Canvas UI。
- Agent 只能调用工具注册表中已授权的工具。
- 业务模块不能直接依赖其他模块的私有文件，只能依赖公开接口。
- 不允许循环依赖。

---

# 第五部分：本地数据与项目文件

## 5.1 本地优先数据结构

建议把小型结构化数据放进 SQLite，把图片、视频和原始文件放在文件系统中。不要把大图片和视频二进制直接塞进 SQLite。

建议目录：

```text
%APPDATA%/JY-OS/
  app.db                    # 应用级配置、最近项目、供应商配置元数据
  secrets/                  # 仅存加密凭证数据；密钥通过 OS 安全能力保护
  logs/                     # 轮转日志，默认脱敏
  cache/                    # 可清理缓存、缩略图缓存
  crash-reports/            # 本地崩溃诊断，分享前需用户确认

用户指定的工作区目录/
  workspace.json            # 工作区标识、版本、路径和配置
  workspace.db              # 项目、画布、节点、任务引用等结构化数据
  assets/
    originals/              # 原始素材
    generated/              # AI 生成结果
    thumbnails/             # 缩略图
    derived/                # 裁切、预览和派生文件
  exports/                  # 用户主动导出的结果
  backups/                  # 轮转备份
```

实际文件布局允许后续调整，但数据访问必须经过 Storage Adapter，不能在各业务模块中散落路径拼接。

## 5.2 数据库建议

- SQLite 用于本地元数据和任务记录。
- 每个工作区保存自己的 `workspace.db`，避免多个工作区数据全部耦合在一个数据库。
- `app.db` 保存应用级设置和最近打开项目列表。
- 数据库启用 WAL 模式，读写访问通过单一 Repository/写入队列协调。
- 所有数据库 schema 变更必须有版本号和迁移脚本。
- 数据库定期做完整性检查，提供手动备份和恢复。
- 不允许多个进程各自随意写同一个数据库；一个工作区的写入必须有明确的协调机制。

SQLite WAL 可以让读与写并行，但同一时刻仍只有一个写入者；WAL 也不适合放在网络文件系统上。因此工作区数据库应放在本机 NTFS 磁盘，不应直接把正在使用的数据库放到 SMB 网络盘或依赖云盘实时同步数据库文件。

## 5.3 关键数据实体

第一阶段至少设计以下数据表/聚合：

- `workspaces`：工作区。
- `projects`：项目。
- `canvas_documents`：画布文档。
- `canvas_nodes`：节点元数据、节点类型、位置、尺寸、业务数据引用。
- `canvas_edges`：连接关系。
- `assets`：素材元数据、文件哈希、路径、尺寸、类型、来源。
- `tasks`：任务 ID、类型、状态、输入、输出引用、进度、重试次数、费用估算、错误码。
- `task_events`：任务状态变化事件。
- `agent_sessions`：Agent 会话。
- `agent_runs`：Agent 执行实例。
- `tool_calls`：工具调用记录、授权记录、结果摘要。
- `providers` / `models`：供应商和模型元数据，不保存明文密钥。
- `skills`：Skill 元数据、版本、状态和权限声明。
- `schema_migrations`：数据库迁移记录。

## 5.4 自动保存与恢复

- 用户操作先更新内存中的领域状态，再由保存服务合并短时间内连续变化。
- 位置拖动等高频操作采用防抖和批量事务；关键操作及时持久化。
- 关闭窗口前执行保存屏障（save barrier），有未完成写入时提示或等待完成。
- 程序异常退出后，启动时检查未完成任务和数据库状态。
- 任务与素材采用引用关系，删除项目时先检查引用，不直接清理其他项目正在使用的文件。
- 提供“恢复上次会话”和“从最近备份恢复”。

---

# 第六部分：无限画布专项设计

## 6.1 画布领域模型

画布必须有自己的中立数据结构：

```ts
interface CanvasDocument {
  id: string;
  projectId: string;
  schemaVersion: number;
  title: string;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  viewport: CanvasViewport;
  updatedAt: string;
}

interface CanvasNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  size?: { width: number; height: number };
  zIndex?: number;
  data: Record<string, unknown>;
  assetRefs?: string[];
  taskRef?: string;
}
```

最终类型必须由代码定义并通过 Zod 校验；以上仅展示概念结构。

## 6.2 画布性能要求

- 视口、节点数据和 React UI 状态分离。
- 节点组件使用稳定引用和细粒度订阅，避免移动一个节点导致全部节点重渲染。
- 大图和视频只加载可视区域内需要的预览；原图按需读取。
- 缩放期间使用低分辨率预览，停止缩放后再加载高清资源。
- 视口外节点按测试结果采用隐藏、简化或虚拟化。
- 边的绘制和命中测试不能让每次鼠标移动都遍历全部节点。
- 拖动、连线和框选必须有明确的交互状态机。
- Undo/Redo 记录语义化命令或增量变更，不要每次复制整份画布。
- 大型项目采用增量保存，并能从备份恢复。

## 6.3 画布节点类型

先建立可扩展节点注册表，不要在一个组件里写满所有节点分支。

第一批节点：

- TextNode：提示词、说明、文本资料。
- ImageNode：图片素材和生成结果。
- ReferenceNode：参考图、多图输入。
- ModelTaskNode：模型任务配置和状态。
- VideoNode：视频素材和结果。
- GroupNode：分组和整理。
- AgentTaskNode：Agent 创建或执行的任务。
- OutputNode：导出和交付结果。

每类节点拥有独立的 Renderer、Inspector、Serializer 和 Capability 声明。

---

# 第七部分：模型服务与成本控制

## 7.1 Provider Adapter

所有模型能力统一从 Provider Center 进入，不允许业务 App 直接写 URL 并请求模型。

建议的标准能力接口：

```ts
interface ModelProvider {
  id: string;
  capabilities: ModelCapability[];
  chat?(input: ChatInput): Promise<ChatResult>;
  generateImage?(input: ImageGenerationInput): Promise<ImageResult>;
  editImage?(input: ImageEditInput): Promise<ImageResult>;
  generateVideo?(input: VideoGenerationInput): Promise<VideoTaskResult>;
  getTaskStatus?(taskId: string): Promise<ProviderTaskStatus>;
  cancelTask?(taskId: string): Promise<void>;
}
```

不同模型支持的能力不同，必须读取 Capability Registry，而不是假设所有模型都支持多参考图、遮罩、图像尺寸、seed、流式输出或任务取消。

## 7.2 API 适配层

首批支持：

1. OpenAI 兼容 Chat Completions。
2. 按需支持原生 Responses API。
3. 图片生成与图片编辑适配器。
4. 视频任务提交、轮询和下载适配器。
5. 用户自定义 Base URL、Header 和模型名称映射。

请求标准化字段应包括：任务类型、模型 ID、提示词、参考图、遮罩、尺寸、比例、质量、用户参数、回调/轮询策略、超时和成本估算。

原始供应商字段允许通过 `providerOptions` 扩展，但必须由适配器负责校验和转换。

## 7.3 凭证和隐私

- API Key、Bearer Token、账号密码只能由 Main Process 或受控 Utility Process 读取。
- Windows 下使用 Electron `safeStorage` 的异步 API 加密本地凭证；不能把密钥直接存 JSON、SQLite 明文字段、日志、崩溃报告或画布数据。
- Renderer 只获得脱敏后的供应商状态，例如“已配置”“连接失败”，不能拿到完整密钥。
- Electron 当前文档已将同步 `safeStorage` API 标为弃用，并计划在 Electron 46 移除；新项目必须直接使用异步 API。
- 需要说明：本机 DPAPI 主要保护同一台电脑的其他用户，不等于能抵抗同一 Windows 用户下已经获得执行权限的恶意程序。
- 导出工作区时默认不导出凭证。

## 7.4 费用控制

每个任务至少记录：

- 供应商、模型、任务类型。
- 输入输出规模（可获得时）。
- 预估费用、供应商返回费用（可获得时）。
- 发起人、时间、项目和关联 Agent。
- 状态、重试次数和是否已发生外部请求。

必须提供用户可配置的单次任务限额、批量任务数量限制、Agent 最大步骤数和最大运行预算。

**特别规则：** 如果请求可能已到达模型供应商，但客户端没有收到响应，不能盲目自动重发收费任务。应标记为 `unknown` 或 `reconcile_required`，优先查询供应商任务状态；供应商没有查询能力时，提示用户确认后再发起新任务。

---

# 第八部分：后台任务引擎

## 8.1 任务状态机

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> running
  running --> succeeded
  running --> failed
  running --> retry_wait
  running --> cancelled
  running --> unknown
  retry_wait --> queued
  unknown --> reconcile_required
  reconcile_required --> succeeded
  reconcile_required --> failed
  reconcile_required --> queued
  queued --> cancelled
  failed --> queued: 用户手动重试
```

核心要求：每个任务都有唯一 ID、输入快照、输出引用、状态历史、取消标志、超时、重试策略和关联项目。

## 8.2 第一阶段调度策略

- 使用 SQLite 持久化任务队列，不引入 Redis。
- 任务队列按类型和供应商设置并发上限。
- 支持优先级：交互任务、普通任务、批量任务。
- 支持暂停、继续、取消和失败重试。
- 重试采用指数退避并设置最大次数；对已收费或不确定状态的任务不盲目重试。
- 通过事件向 UI 推送进度，Renderer 不轮询整张数据库。
- 应用关闭时优雅停止 Worker；可安全恢复的任务在下次启动时恢复，不可安全恢复的任务标记为待确认。

## 8.3 为什么不先上 Redis / BullMQ

Redis 和 BullMQ 适合服务端、多实例和高并发任务平台。JY-OS 第一版是单机应用，SQLite 已足以持久化本地任务状态。等未来出现云端任务中心、多用户共享任务、多个 Worker 主机时，再在云端部署 Redis/BullMQ；不要为了“架构看起来专业”提前引入维护负担。

---

# 第九部分：Agent、Skills 与 MCP

## 9.1 Agent 采用可恢复的有状态执行

第一版不做无边界的自主 Agent。采用明确的步骤状态机：

1. 接收用户目标。
2. 读取当前项目允许访问的上下文。
3. 生成计划，并明确要调用的工具。
4. 对高风险动作申请用户批准。
5. 调用 Tool Registry 中已授权的工具。
6. 校验工具结果。
7. 更新任务状态和画布节点。
8. 达到成功、失败、暂停或预算上限后结束。

每次运行必须有最大步骤数、最大时间、最大 Token/金额预算、工具调用次数限制和可取消机制。Agent 每一步的计划、工具、参数摘要、结果和错误都写入运行记录。

## 9.2 Tool Registry

工具必须声明：

- 工具 ID、名称、说明和版本。
- 输入 JSON Schema、输出 Schema。
- 所需权限范围。
- 是否会产生费用或外部副作用。
- 是否需要用户逐次确认。
- 超时和取消方式。
- 执行位置（Main、Utility Process、本地 MCP 或远端服务）。

Agent 不能自由拼接任意系统命令，也不能因为模型要求就绕过权限。

## 9.3 Skills 结构

建议一个 Skill 一个独立目录：

```text
skills/
  ecommerce-detail-page/
    skill.yaml
    SKILL.md
    input.schema.json
    output.schema.json
    examples/
    tests/
```

Skill 主要描述专业方法、步骤、约束和输出格式。纯文本 Skill 不应自动获得系统权限；需要执行动作时必须通过显式注册的工具。

Skill 必须有版本、启用/停用、输入输出校验、测试案例和变更记录。

## 9.4 MCP 安全要求

- MCP Server 默认不自动信任，安装和首次连接时显示服务器来源、工具列表和权限。
- 读取文件、发送数据、访问网络、运行命令等动作分别声明权限。
- 高风险或有外部副作用的调用必须逐次确认，或由用户建立明确的授权规则。
- 工具描述和服务器返回内容一律视为不可信数据，不能将其当作系统指令。
- MCP Server 在 Utility Process 或隔离子进程中运行；不能把第三方工具加载进 Main Process。
- 允许用户随时禁用服务器、撤销权限和查看调用记录。

MCP 规范本身也强调工具调用授权、数据隐私和用户对活动的知情同意；这些保护必须由宿主应用落实。

---

# 第十部分：App 与插件扩展体系

## 10.1 分阶段开放

| 阶段 | 方式 | 权限级别 |
|---|---|---|
| V1 | 内置 App 模块 | 按模块声明权限，随主程序发布 |
| V1.x | Skill 包和工作流模板 | 默认无本地系统权限，工具另行授权 |
| V2 | MCP Server | 进程隔离、按工具授权 |
| V3 | 第三方 UI App 插件 | 独立 Renderer/受限 iframe 或独立进程，通过 App SDK 通信 |
| V4 | 应用市场 | 签名、版本、来源、权限审核、撤销和更新机制 |

禁止为了快速实现插件而允许第三方 JS 直接运行在主应用 Renderer 或 Main Process 中。

## 10.2 App Manifest 概念

每个 App 需要声明：ID、名称、版本、入口、所需权限、支持的任务类型、使用的工具和数据访问范围。App 的业务数据通过核心服务接口读写，不能直接操作数据库表。

---

# 第十一部分：安全、隐私与可靠性

## 11.1 Electron 安全基线

所有窗口默认：

- `nodeIntegration: false`
- `contextIsolation: true`
- `sandbox: true`
- 设置严格 Content Security Policy。
- 只加载本地可信界面；不允许远程页面直接获得 Node 能力。
- Preload 只暴露逐条定义的 API。
- 所有 IPC 请求通过 Zod 校验参数，并检查发送方窗口和权限。
- 限制新窗口、导航和外部 URL；外部链接通过受控流程打开。
- 不关闭 `webSecurity`。

Electron 官方安全清单明确建议开启上下文隔离、进程沙箱、限制导航和窗口创建、验证 IPC 发送方，并避免向不可信内容暴露 Electron API。

## 11.2 日志与数据隐私

- 默认本地日志，不默认上传用户图片、提示词、文件名、API Key 或完整 API 请求。
- 日志字段做脱敏，限制体积并轮转。
- 诊断包由用户主动导出，导出前展示包含内容并允许排除文件。
- 崩溃上报和使用分析必须有清晰开关和告知。
- 不将模型 Key、用户账号密码、授权 Header 写进 Git、代码、示例配置或测试快照。

## 11.3 可靠性机制

- 所有外部 API 设置连接超时、请求超时和可取消机制。
- 任务有状态历史，程序异常退出后能够恢复或标记为待确认。
- 文件写入采用临时文件 + 原子替换，避免写一半损坏项目。
- 数据库执行迁移前自动备份。
- 项目导入先验证文件清单、大小和 schema 版本。
- 任何批量删除和覆盖操作必须有确认或回收站机制。

---

# 第十二部分：项目工程结构

建议使用 pnpm workspace，但第一版不要引入 Turborepo、Nx 等额外编排层。等构建和团队规模真正需要时再加入。

```text
jy-os/
  apps/
    desktop/
      src/
        main/                 # Electron Main
        preload/              # typed bridge
        renderer/             # React UI
        utility/              # Utility Process entrypoints
      forge.config.ts
      vite.*.config.ts
  packages/
    contracts/                # IPC、DTO、Zod schema
    domain/                   # 领域模型和业务规则
    storage/                  # SQLite、文件存储、Repository
    task-engine/              # 队列、状态机、调度
    provider-sdk/             # 模型统一接口
    provider-adapters/        # 各供应商适配器
    agent-runtime/            # Agent 执行内核
    skill-registry/           # Skill 管理和加载
    mcp-gateway/              # MCP 连接与授权
    canvas-core/              # 画布数据模型、命令、序列化
    canvas-renderer/          # Canvas Adapter 与具体渲染引擎
    asset-manager/            # 素材与缩略图
    app-sdk/                  # 内置应用模块接口
    ui-kit/                   # 统一 UI 组件和设计令牌
  docs/
    architecture/             # 总设计、模块设计、ADR
    security/                 # 威胁模型、权限说明
    testing/                  # 测试策略和性能基线
    runbooks/                 # 构建、发布、恢复手册
  tests/
    integration/
    e2e/
  scripts/
  .github/workflows/
  pnpm-workspace.yaml
  package.json
  README.md
  ARCHITECTURE.md
  SECURITY.md
```

模块可以在实现中合并目录，但不允许把所有业务逻辑放进 `main.ts`、`App.tsx`、单个 `server.ts` 或一个超大 Store。

---

# 第十三部分：测试与质量门禁

## 13.1 每次提交都必须通过

1. TypeScript 类型检查。
2. ESLint。
3. Prettier 检查。
4. 单元测试。
5. 关键模块集成测试。
6. 构建测试。
7. Windows 安装包冒烟测试（发布候选版本）。

## 13.2 必须建立的测试场景

| 测试域 | 最低要求 |
|---|---|
| 画布 | 新建/删除/移动节点、连线、撤销重做、自动保存、重启恢复 |
| 数据库 | 迁移、损坏检测、备份恢复、多项目隔离 |
| 任务引擎 | 排队、并发上限、取消、重试、应用退出恢复、未知收费状态处理 |
| Provider | 超时、限流、无效响应、断网、模型能力不匹配 |
| Agent | 超步骤、超预算、工具失败、用户拒绝授权、循环调用阻止 |
| MCP | 未授权工具拒绝、撤销权限、恶意工具描述不提升权限 |
| 安全 | Renderer 无 Node 访问、IPC 非法参数拒绝、密钥不出现在日志 |
| 打包更新 | 首装、覆盖安装、升级、卸载、用户数据保留 |

## 13.3 性能基线

Stage 0 先定义一台可重复测试的 Windows 参考机（建议 16GB RAM、SSD、主流四核 CPU、集成显卡），并保存测试数据。以下是初始验收目标，不是未经测试的性能承诺：

- AI 请求运行期间，画布仍可拖动、缩放、选择和编辑。
- 画布交互不触发整个应用的全量 React 重渲染。
- 首屏、工作区打开、项目加载分别测量 P50/P95。
- 以 100、300、500、1000 个节点分档测试，分别记录轻量节点和媒体节点比例。
- 记录平移/缩放帧率、长任务、内存、CPU、图片纹理占用和保存延迟。
- 对项目打开、导入和自动保存进行 10 次以上重复测试，避免凭一次体验判断。

**技术门槛：** 如果 `@xyflow/react` 在目标数据量下无法达到可接受交互体验，则在 Stage 0 结束前转向 PixiJS 或混合渲染；不能等整个项目写完才发现画布引擎选错。

---

# 第十四部分：安装包、更新与发布

- 只先构建 Windows x64 安装包。
- 使用 Electron Forge 8 的稳定构建链，确定 Squirrel.Windows 或 MSI 安装方式后再定最终 Maker。
- 若采用 Squirrel.Windows，使用 Electron 对应的自动更新机制；更新包和元数据放在受控发布地址。
- 正式面向公众分发时建议进行 Windows 代码签名；签名证书会产生额外费用，应列入商业化预算。
- 自动更新必须校验发布来源和版本，失败时保留可回滚能力。
- 更新不能覆盖用户工作区、素材目录、数据库或凭证。
- Release 必须附带版本号、变更记录、已知问题和回滚说明。

---

# 第十五部分：未来云端扩展边界

第一版不依赖云端，但数据结构和接口不能把未来云端道路堵死。

未来可能增加：

- 账号、授权和订阅。
- 模型额度、消费流水和团队配额。
- 云端素材存储与备份。
- 跨设备项目同步。
- 团队共享和实时协作。
- 云端 Agent Worker。
- 企业私有化部署。

扩展原则：

1. 桌面端业务模块通过接口访问本地 Repository，不直接依赖 SQLite 具体实现。
2. 未来增加 Cloud Repository / Sync Adapter，而不是让每个模块分别写云 API。
3. 本地工作区仍然可读、可导出，不能因账号服务不可用就无法打开本地项目。
4. 真正多人协作时再引入 Yjs/CRDT 或等价方案；不要把 SQLite WAL 数据库文件当作多人同步协议。
5. 云端使用 PostgreSQL 等服务端数据库；本地 SQLite 与云端数据库通过领域 API/同步协议传递变更，不共享数据库文件。

---

# 第十六部分：费用预算口径

## 16.1 第一阶段可避免的费用

在完全本地优先的阶段，以下项目可以不购买：

- 专用云服务器。
- 云端 PostgreSQL。
- Redis。
- Kubernetes。
- 自建 GPU 服务器。
- 云端对象存储。
- 实时协作服务。

Electron、React、Vite、TypeScript、SQLite、Zustand、React Flow 等基础技术选型本身不要求按用户数支付软件许可费，但仍需逐项检查第三方依赖许可证和商标要求。

## 16.2 仍可能发生的费用

- 模型 API（Token、图片、视频等）。
- 开发和测试电脑。
- 域名、下载分发和自动更新流量。
- Windows 代码签名证书（正式分发建议）。
- 代码托管、CI 超出免费额度后的费用。
- 用户主动启用云备份/同步后产生的服务器、存储和流量费用。
- 第三方商业 SDK 或闭源服务（如未来引入）。

因此，“除 Token 外零成本”不是绝对承诺；准确说法是：**第一阶段可以不承担专用云端基础设施的固定月费，主要额外成本是分发、签名和开发维护。**

---

# 第十七部分：实施路线与阶段验收

## Stage 0：架构验证与技术 Spike

**目标：先验证高风险技术，不开发完整业务。**

交付物：

- Electron + React + TypeScript + Forge 8 的最小 Windows 桌面壳。
- Main / Preload / Renderer / Utility Process IPC 样例。
- Windows 凭证异步加密读写样例。
- SQLite + native module 打包验证、迁移和备份样例。
- React Flow 与 PixiJS 的画布性能对比报告。
- 自动更新和安装包试验。
- ADR 技术决策记录。

验收：可以在干净 Windows 环境安装、启动、创建测试工作区、保存并重启恢复；后台模拟任务运行时界面不会卡住。

## Stage 1：桌面基础框架

范围：应用外壳、设置、工作区管理、日志、文件选择、快捷键、主题、版本信息。

验收：应用启动稳定；IPC 安全规则生效；用户数据目录明确；没有密钥泄露。

## Stage 2：本地项目与素材系统

范围：SQLite、工作区、项目、资产目录、缩略图、自动保存、备份恢复、导入导出。

验收：断电/强制关闭模拟后，项目数据能恢复到最后一次成功持久化状态；项目之间素材引用不混乱。

## Stage 3：无限画布 MVP

范围：文本、图片、参考图、生成任务、输出节点；拖动、缩放、连线、分组、撤销重做。

验收：完成性能阶梯测试；保存、重启、重新打开后画布状态一致；画布引擎通过 Adapter 隔离。

## Stage 4：模型中心与任务引擎

范围：供应商设置、模型能力注册、聊天/图片/图片编辑、任务队列、并发、取消、重试和成本记录。

验收：模拟超时、断网、限流、未知收费状态；没有出现任务重复收费的盲目重试。

## Stage 5：Agent + Skills + MCP

范围：单 Agent 执行循环、计划、工具注册、审批、预算、运行记录、Skill 管理、MCP 连接。

验收：可完成一个限定电商图片工作流；超出权限/预算/步骤上限会停止；所有工具调用可追踪。

## Stage 6：创作 App 扩展

范围：电商策划、主图、详情页、换装、批量生产、视频应用；统一 App SDK。

验收：每个 App 独立模块化；不会直接绕过模型中心和任务引擎。

## Stage 7：商业化与可选云能力

范围：用户授权、额度、消费记录、云备份、跨设备同步、团队和权限。

验收：云服务故障时，本地项目仍可打开和导出；云端成本可按用户、组织和任务核算。

---

# 第十八部分：防止再次出现旧项目式技术债的硬性规则

1. 不允许把整个后端或一个业务域写进单个超大文件。
2. 不允许一个 React 组件同时承担页面布局、数据库操作、模型请求和任务状态机。
3. 不允许 Renderer 直接访问文件系统、凭证和模型 API。
4. 不允许 Agent 直接执行任意 Shell 命令或访问整个磁盘。
5. 不允许一个全局 Store 保存所有业务数据。
6. 不允许把模型供应商特有参数扩散到每个 App。
7. 不允许没有任务 ID、状态机和重试策略的后台任务。
8. 不允许没有数据库迁移脚本就修改持久化结构。
9. 不允许无测试地修改任务引擎、数据层、画布引擎和权限系统。
10. 不允许把 alpha/beta 依赖直接用于正式发行。
11. 不允许为了未来可能出现的规模提前引入微服务、Redis、Kubernetes 或复杂 Agent 框架。
12. 每项重大技术变更必须有 ADR，记录为什么换、替代方案、成本和回滚方式。
13. 每个阶段都必须有可运行版本，不接受连续数月只堆代码而没有可测试的软件。
14. 关键模块设置自动化回归测试；性能退化必须在 CI 或专项基准中可被发现。

---

# 第十九部分：第一版可交付范围（MVP）

第一版不要承诺复刻 DX-OS 的所有概念，而是先交付一个实际能工作的创作工作台：

- Windows 安装、启动和更新。
- 创建/打开本地工作区和项目。
- 一个可保存的无限节点画布。
- 文本、图片、参考图和生成结果节点。
- 配置一个或多个模型 Provider。
- 至少打通一条完整的图片生成/编辑链路。
- 有任务队列、进度、取消、失败提示和任务记录。
- 自动保存、备份、恢复和项目导出。
- 日志脱敏、凭证安全存储。

Agent、Skills、MCP 和视频可以在 MVP 基础稳定后逐步加入；不要为了展示功能数量牺牲首版可靠性。

---

# 第二十部分：当前待验证事项与风险

| 风险 | 影响 | 验证/缓解方式 |
|---|---|---|
| React Flow 在高密度媒体画布下性能不足 | 无限画布体验不达标 | Stage 0 与 PixiJS 做可重复性能对比；保持 Canvas Adapter |
| Electron 安装包偏大、内存占用较高 | 低配置设备体验一般 | 按需加载、缩略图、资源释放、进程拆分；定义最低配置 |
| SQLite 原生依赖在 Windows 打包中出现 ABI 问题 | 安装包启动失败 | Stage 0 验证 native rebuild、干净机器安装和升级 |
| 第三方模型接口差异太大 | 模型接入维护成本高 | Provider Adapter + Capability Registry + 契约测试 |
| 收费请求超时后重复发起 | 用户重复付费 | unknown/reconcile 状态，禁止盲目自动重试 |
| Agent 工具权限过宽 | 本地文件和隐私风险 | 工具权限白名单、最小权限、审批和审计 |
| 依赖升级频繁 | 稳定性回归 | 锁版本、维护窗口、自动化回归和版本回滚 |
| 一开始范围过大 | 项目无法按期交付 | 以 MVP 为硬边界，按阶段验收 |

---

# 附录 A：关键官方技术参考

以下资料用于核对技术能力和后续实施，不代表所有依赖版本已经在 JY-OS 项目中锁定。

1. Electron 发布节奏与支持策略：<https://www.electronjs.org/docs/latest/tutorial/electron-timelines>
2. Electron 45 发布说明：<https://www.electronjs.org/blog/electron-45-0>
3. Electron 进程模型：<https://www.electronjs.org/docs/latest/tutorial/process-model>
4. Electron Utility Process：<https://www.electronjs.org/docs/latest/api/utility-process>
5. Electron 安全建议：<https://www.electronjs.org/docs/latest/tutorial/security>
6. Electron safeStorage：<https://www.electronjs.org/docs/latest/api/safe-storage>
7. Electron Forge 8 发布说明：<https://github.com/electron/forge/releases>
8. Electron Forge Vite 插件：<https://www.electronforge.io/config/plugins/vite>
9. Electron 自动更新：<https://www.electronjs.org/docs/latest/api/auto-updater>
10. Node.js 发布状态：<https://nodejs.org/en/about/previous-releases>
11. React Flow / xyflow 仓库及许可：<https://github.com/xyflow/xyflow>
12. PixiJS 渲染器说明：<https://pixijs.download/v8.14.3/docs/rendering.html>
13. SQLite WAL：<https://www.sqlite.org/wal.html>
14. MCP 规范中的用户授权和工具安全建议：<https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2025-06-18/index.mdx>
15. Playwright Electron 测试：<https://playwright.dev/docs/api/class-electron>

---

# 附录 B：架构裁决

**当前建议裁决：**

- [x] Windows 桌面软件为唯一首发形态。
- [x] 新建独立代码仓库，不直接复制 JY-Canvas 旧工程。
- [x] 采用 Electron + React + TypeScript。
- [x] 采用模块化单体，不采用微服务。
- [x] 本地优先，云端能力后置。
- [x] SQLite + 本地文件作为首发存储。
- [x] 任务持久化，耗时任务由 Utility Process 执行。
- [x] Provider Adapter 统一管理模型接入。
- [x] Agent 使用有状态执行内核和最小权限工具注册表。
- [ ] 画布最终渲染引擎：Stage 0 基准测试后正式裁决。
- [ ] 视频工作流：Stage 4 后结合真实模型接口确定。
- [ ] 第三方 App 插件协议：内部 App SDK 稳定后再制定。
- [ ] 云端数据库和协作协议：有真实商业需求后再启动。

**本文件是 v0.1 架构基线，不是立即开工的逐文件编码任务书。** 下一步应先执行 Stage 0，交付技术验证报告和 ADR，再冻结 v1 技术清单。
