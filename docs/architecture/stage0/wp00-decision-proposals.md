# JY-OS WP-00 决策建议书（待负责人裁决）

- 文档版本：v0.1
- 日期：2026-11-25
- 性质：**决策建议**，不是决策本身。本文件不冻结任何架构。
- 项目负责人：ChatGPT（唯一裁决人）
- 执行角色：技术执行工程师
- 依据：Stage 0 任务书、负责人审查裁决 v0.1、WP-00 官方资料核对

> 说明：以下"建议"均基于官方资料核对 [官方]/[npm] 与推断 [推断]，**未在本机运行验证**（除标注 [本机] 的检查）。所有方案都给出"采用条件 / 不采用条件 / 验证方式"。

---

## 1. 决策项总表

| 编号 | 决策项 | 本轮建议 | 是否冻结 | 归属 |
|---|---|---|---|---|
| P1 | 桌面容器 Electron vs Tauri | Electron 45.5.0 首选，Tauri 对照；**均不冻结** | 否 | WP-01 后裁决 |
| P2 | Node / pnpm 精确版本与锁定文件 | Node 24.22.3 + pnpm 12.23.0；**请负责人批准写入锁定文件** | 否 | 负责人批准 |
| P3 | TypeScript 7 vs 6 + Lint 工具 | **建议 TS7 + Oxlint**；若受阻回退 TS6 | 否 | 负责人裁决 |
| P4 | 画布引擎 | React Flow / PixiJS / 混合三候选；不冻结 | 否 | WP-02 后裁决 |
| P5 | SQLite 驱动与原生模块 | better-sqlite3 主候选；先查 prebuild，再谈工具链 | 否 | WP-03 后裁决 |
| P6 | 后台任务运行位置 | utilityProcess 默认 + worker_threads 补充 | 否 | WP-03 后裁决 |
| P7 | Agent / 模型 / MCP 接口边界 | Adapter + Registry 分层；Mock 优先；不接真实付费/Server | 否 | WP-04 后裁决 |

---

## 2. 各决策项详细建议

### P1 桌面容器：Electron 45.5.0（首选候选） vs Tauri 2.12.6（对照）

- **建议**：以 Electron 45.5.0 为首选，保留 Tauri 对照；**本轮不冻结**。
- **理由** [官方][推断]：Electron 与 React/TS 生态天然适配，Node 本地文件/任务/AI 集成能力直接可用，utilityProcess 成熟；Tauri 包体优势明显（最小 <600KB）且 Rust 安全模型好，但 Windows 开发强依赖 Microsoft C++ Build Tools + WebView2 + Rust [官方]，与"暂不安装大型工具链"约束冲突。负责人 3.3 已判断 Electron 为首选。
- **采用条件**：WP-01 本机最小启动、文件对话框/读写、IPC、崩溃隔离、打包全部通过，且冷启动/空闲内存/包体在可接受范围。
- **不采用条件**：本机实测启动过慢/内存过高/打包失败且无解；或 Tauri 在对照原型中显著优于 Electron 且安装工具链成本可接受（需负责人另行授权安装）。
- **验证方式**：WP-01 双端最小原型；固定 Q8 参考机；记录启动时间、空闲内存、包体、开发体验。包体小**不是**唯一决定因素。

### P2 Node 24.22.3 LTS + pnpm 12.23.0 与版本锁定文件

- **建议**：Node 24.22.3（LTS Krypton）为构建基线；pnpm 12.23.0 为包管理器；**请负责人批准**写入 `.nvmrc`、`.node-version`、`packageManager` 字段。本轮按 Q9 **未写入**。
- **理由** [官方][npm]：Node 24 为 LTS，与 Electron 45 内嵌 Node 24.22.0 主版本一致；pnpm 12 支持 Node 24；单一 lockfile 便于复现。
- **采用条件**：负责人批准写入；WP-01 在该版本组合下构建通过。
- **不采用条件**：WP-01 发现版本组合失败，以可复现证据改选其他 LTS 补丁；或负责人决定不锁定具体补丁。
- **验证方式**：WP-01 使用 Node 24.22.3 + pnpm 12.23.0 执行 `create-electron-app --template=vite-typescript` 的 dev / make；本机当前 Node 22.22.2 [本机] 仅作 WP-00 探测。

### P3 TypeScript 7.0.2 + Oxlint（关键裁决项）

- **建议**：首选 **TypeScript 7.0.2** 作为类型检查器，lint 选 **Oxlint 1.95.0**（不依赖 TS Compiler API），避免双 TS 版本配置；若核心链路任一受阻，回退 TS 6.0.3 稳定线并记录迁移条件。
- **理由** [官方]：TS7 已正式发布、类型检查与 TS6 兼容、性能显著提升；但 **TS7 不提供稳定 programmatic API**，`typescript-eslint` / Volar 需 TS6。Oxlint 官方明确支持 TS7 语义（tsgolint/tsrs 后端）。
- **与负责人 Q3 的关系**：Q3 要求"核心链路全通过则采用 TS7；关键工具受阻则暂用 TS6；禁止双 TS 版本长期复杂配置"。本建议试图用 Oxlint 规避 typescript-eslint 对 TS6 的依赖，从而在不引入双版本的前提下采用 TS7。**这只是方案建议，是否成立需 WP-01 实测；本执行工程师不裁决。**
- **采用条件（TS7）**：React JSX 类型检查、Vite 8 + Forge 8 构建、Oxlint、Vitest、IDE/AI 工具诊断跳转全部通过，且无需任何依赖 TS Compiler API 的工具。
- **不采用条件（回退 TS6）**：任一必需工具只能依赖 TS Compiler API；或 AI 编程工具在 TS7 下诊断/跳转不可用，影响开发效率。
- **验证方式**：WP-01 逐项实测并记录命令与结果；不得把"官方声明兼容"写成"本机已验证"。

### P4 画布引擎：React Flow / PixiJS / 混合（三候选，不冻结）

- **建议**：保留三条候选路线，通过 Canvas Adapter 隔离业务层；WP-02 按强制档 100/500/1000 节点实测后再裁决。
- **理由** [官方][推断]：`@xyflow/react` 13.0.3（MIT）节点交互开箱即用，适合工作流；`pixi.js` 8.23.0（MIT）WebGL renderer 被官方标为"stable & recommended"，适合大量视觉对象与缩略图；混合架构兼顾两者但复杂度更高。
- **采用条件**：在用真实节点/连线/缩略图负载下，视口裁剪、按需加载、交互延迟与内存增长满足可测量基线（目标值由负责人在参考机上冻结后确定）。
- **不采用条件**：单一路线在 1000 节点档出现明显卡顿/内存泄漏，且混合方案收益不足；或混合方案维护成本超出收益。
- **验证方式**：WP-02 统一测试数据集；不得用静态截图或空节点数量证明性能；可选探索档 3000 节点单独标注。

### P5 SQLite 驱动与原生模块打包

- **建议**：`better-sqlite3` 13.2.0（MIT）为主候选；**先验证 Electron 45 ABI 的预编译二进制与 `@electron/rebuild` 需求，再决定是否申请安装 MSVC/Windows SDK**。
- **理由** [官方][npm]：better-sqlite3 性能优、事务完整、支持 WAL 与 worker_threads；主流平台有 prebuild；Forge 在 start/package 阶段用 `@electron/rebuild` 按 Electron 内置 Node 重建原生模块。本机 MSVC/Windows SDK 状态为"未在标准路径发现，待人工确认" [本机]，未获授权安装。
- **采用条件**：WP-03 验证 prebuild 可用或 rebuild 在现有环境成功，且备份/恢复/迁移方案通过。
- **不采用条件**：必须本地编译但无工具链且负责人不授权安装；或 WAL/并发/崩溃恢复验证失败。
- **验证方式**：WP-03 实测建库、迁移、事务、崩溃重开、备份恢复；素材放本机 NTFS，不放 SMB/云同步盘（WAL 不支持网络文件系统 [官方]）。

### P6 后台任务运行位置

- **建议**：任务执行器默认用 Electron `utilityProcess`（独立进程 + Node + MessagePort，崩溃隔离 [官方]）；CPU 密集纯计算下沉 `worker_threads` [官方]；外部 CLI/第三方工具用独立子进程；统一 Task Runner Adapter 抽象。
- **采用条件**：WP-03 验证任务不阻塞 UI、取消后资源释放、应用退出后状态可恢复（interrupted 语义）。
- **不采用条件**：进程开销超出收益，或 IPC 复杂度导致不可维护（以可复现证据判定）。
- **验证方式**：WP-03 用 Mock 任务测取消、超时、重试、并发上限；记录任务执行时 UI 响应性。

### P7 Agent / 模型 / MCP 接口边界（仅接口建议，不实现）

- **建议**：Model Provider Adapter + Capability Registry 统一聊天/图片/编辑/视频；Agent 规划与工具执行分离；Tool Registry / Skill Manifest / MCP Adapter 接口草案；执行限制（最大步骤、最大时长、并发上限、allowlist、用户确认、循环检测）。使用 Mock Provider 与 Mock Tool，**不接真实付费模型、真实 MCP Server、真实密钥**。
- **安全依据** [官方]：MCP 规范要求 per-client consent、禁止 token passthrough、把来自 server 的 URL/输入视为不可信、本地 server 配置前展示完整命令并显式同意。**注意**：MCP 规范并没有"所有工具调用必须逐次用户同意"的泛化条款——"高风险调用逐次确认"是 JY-OS 自身的更严格设计选择，不应误引为规范原文。
- **采用条件**：WP-04 Mock 验证通过，失败场景（超时、循环、越权、取消）有测试记录。
- **不采用条件**：无法在限权限内完成任务执行；或接口设计导致底层依赖 UI/具体 App（违反单向依赖）。
- **验证方式**：WP-04 威胁模型 + Mock 验证 + 失败场景测试；不消耗真实 Token。

---

## 3. 需要负责人裁决的问题（按优先级）

| 编号 | 问题 | 建议 | 影响 |
|---|---|---|---|
| **Q-A** | TS7 + Oxlint 单版本路线是否批准，还是直接回退 TS6？ | 批准 TS7 + Oxlint 候选，WP-01 实测后再定；若实测受阻回退 TS6 | 决定 WP-01 类型/lint 配置 |
| **Q-B** | 是否批准写入 `.nvmrc` / `.node-version` / `packageManager`（Node 24.22.3 / pnpm 12.23.0）？ | 批准写入 | 决定仓库锁定文件 |
| **Q-C** | MSVC/Windows SDK 的人工确认由谁执行？若 WP-03 需要安装，按何种方案申请？ | 负责人指定人工确认；在 prebuild 验证后再谈安装 | 决定 WP-03 能否做原生模块 |
| **Q-D** | 是否接受 P3 中"Oxlint 替代 typescript-eslint 以规避 TS7 API 限制"的路线？ | 接受作为候选 | 决定 lint 工具链 |
| **Q-E** | React Flow attribution：保留还是订阅 Pro？ | 商业发布前决定，Stage 0 不决定 | 影响商业合规 |
| **Q-F** | 本轮审计机是否按 Q8 补齐 GPU/分辨率/磁盘/电源模式信息？ | 请负责人提供或授权只读采集 | 影响性能基线可复现性 |
| **Q-G** | Git 身份（user.name / user.email）由谁配置？ | 请负责人或用户配置；本执行 Agent 不冒用 | 决定首次 commit 能否完成 |

---

## 4. 本轮明确未做的事（防止误读）

- 未安装 electron / vite / tsc / forge / pnpm / 任何 npm 包。
- 未创建 Electron / Tauri / 画布 / 数据库 / Agent 任何原型。
- 未冻结桌面容器、画布引擎、本地数据、任务架构或插件协议。
- 未写 `.nvmrc` / `.node-version` / `packageManager` / `package.json`（等负责人裁决）。
- 未设置 Git remote、未推送。
- 未安装大型系统工具链（MSVC/Windows SDK/Build Tools/Rust）。
- 未接入真实付费模型、真实 MCP Server、生产账户或真实密钥。
- 未绕过任何被安全策略拦截的命令。

**WP-00 完成。按负责人指令停止，等待 ChatGPT 项目负责人审查；WP-01 至 WP-05 未经放行不得开始。**
