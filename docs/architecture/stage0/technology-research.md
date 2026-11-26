# JY-OS WP-00 技术调研与版本核验报告

- 文档版本：v0.1
- 日期：2026-11-25
- 工作包：WP-00 技术调研与版本核验
- 执行角色：技术执行工程师（主执行 Agent）
- 项目负责人：ChatGPT
- 状态：**调研完成，待负责人审查**；未开始 WP-01 至 WP-05
- 证据标注：**[官方]** 官方文档/发布记录 · **[npm]** npm registry 元数据 · **[本机]** 本机实测 · **[推断]** 基于证据推断 · **[待验证]** 需后续 WP 实测

> 范围声明：本报告是**技术调研**，绝大部分结论来自官方资料核对。除明确标注 **[本机]** 的项外，**没有在本机安装或运行任何依赖**；本机全局无 electron / tsc / vite / forge，Node 为 v22.22.2 便携版。不得把本报告解读为"已在本机验证可用"。

---

## 0. 执行摘要

1. **桌面容器**：Electron 45.5.0 为首选候选，Tauri 2.12.6 为对照候选，**均不冻结**。Electron 的优势是 React/TS 生态与 Node 本地能力；Tauri 的优势是包体（最小 <600KB [官方]）与 Rust 安全模型，但 Windows 开发需 Microsoft C++ Build Tools + WebView2 [官方]，与本项目"暂不安装大型工具链"约束冲突。
2. **构建链**：Forge 8.0.1 + plugin-vite 8.0.1 + Vite 8.3.8 是**官方声明兼容**的组合（Forge 8.0.1 release notes 明确"Vite plugin promoted to stable ... targets Vite 8"）。在线配置页仍写 experimental，属滞后文档，已在兼容矩阵登记。
3. **TypeScript**：TS 7.0.2 已正式发布（Go 原生移植，官方基准 8–12x 提速），但**不提供稳定 programmatic API**；`typescript-eslint`、Volar 等需 TS 6。建议 lint 采用 **Oxlint 1.95.0**（官方支持 TS7 语义），可规避双 TS 版本配置——此为建议，**不裁决**，交负责人。
4. **Node / pnpm**：Node 24.22.3 LTS + pnpm 12.23.0 为精确候选；写入 `.nvmrc` / `.node-version` / `packageManager` 之前需负责人批准（本轮按 Q9 未写入）。
5. **画布**：`@xyflow/react` 13.0.3（MIT，节点图交互）与 `pixi.js` 8.23.0（MIT，WebGL 高性能 2D）为两条候选路线；**不得仅凭知名度选择**，WP-02 按 100/500/1000 节点实测后裁决。
6. **本地数据**：`better-sqlite3` 13.2.0（MIT）为主候选，需重点验证 Electron 45 ABI 预编译二进制；MSVC/Windows SDK 状态仍为"未在标准路径发现，待人工确认"，本轮未安装任何工具链。
7. **后台执行**：Electron `utilityProcess` 为首选候选（独立进程 + Node + MessagePort [官方]），`worker_threads` 适合同进程 CPU 密集任务 [官方]，独立子进程为备选；边界见第 5 节。
8. **许可证**：所有核心候选为 MIT 或 Apache-2.0，未见 GPL/AGPL 传染性风险；React Flow attribution 与商业订阅为注意事项，详见许可证清单。

---

## 1. Electron 45.x / Forge 8.x / Vite 8.x / React / TS7 最小兼容矩阵

详见 `compatibility-matrix.md`。要点：

| 环节 | 候选版本 | 结论 | 证据 |
|---|---|---|---|
| Electron | 45.5.0 | 稳定线；官方支持最近 3 个稳定主版本；45 于 2026-10-21 发布 | [官方][npm] |
| Forge CLI / Vite 插件 | 8.0.1 / 8.0.1 | 配套；ESM-only；要求 Node 22.17+（npm 元数据写 22.13.0，取更严格者） | [官方][npm] |
| Vite | 8.3.8 | Forge 8 插件官方目标版本 | [官方][npm] |
| React | 19.3.1 | 稳定线；不使用 canary/next | [npm] |
| TypeScript | 7.0.2 | 类型检查可用；API 受限；与 lint 工具选择强相关 | [官方][npm] |

**Breaking changes 必须带入 WP-01**：[官方] Forge 8 主进程与 preload 产物改为 `.cjs`；`"main": ".vite/build/main.cjs"`；preload 用 `path.join(__dirname, 'preload.cjs')`。在线 Vite 插件页仍显示旧 `.js` 路径，属滞后文档。

**安全 API 强制项**：[官方] Electron `safeStorage` 同步 API 已弃用，Electron 46 移除；新代码使用 `isAsyncEncryptionAvailable` / `encryptStringAsync` / `decryptStringAsync`；Windows 底层为 DPAPI，保护范围"同机其他用户"而非"同用户下其他程序"。

**采用条件 / 不采用条件 / 验证方式**：见 `wp00-decision-proposals.md` P1。

---

## 2. Node 24 LTS 与 pnpm 精确版本选择

### 2.1 Node 24.22.3 LTS（Krypton）[官方]

- nodejs.org previous-releases：v24 状态 LTS，最后更新 2026-11-10；v27 为 Alpha、v26 为 LTS、v20 已 EOL。
- 负责人 Q5 指定 Node 24 为构建基线；Electron 45 内嵌 Node v24.22.0 [官方]，主版本一致，补丁差异可接受。
- 本机当前 Node v22.22.2 [本机] 满足 Forge npm 元数据下限，仅供 WP-00 探测，不作为项目基线。

锁定方法建议（**待负责人批准后才写入根目录**）：

```text
.nvmrc        -> 24.22.3
.node-version -> 24.22.3
```

### 2.2 pnpm 12.23.0 [npm][官方]

- npm latest = 12.23.0；pnpm 官方兼容表显示 pnpm 12 支持 Node 24；许可证 MIT。
- 负责人 Q6 要求 Corepack / `packageManager` 锁定；建议字段值 `"packageManager": "pnpm@12.23.0"`。
- 注意 pnpm 官方安装页当前同时推荐 `npx get-pnpm`（standalone，可不依赖 Node）与 Corepack 路线；本轮**未安装** pnpm（首次 corepack 探测在上一轮因下载未完成而中止，未改变本机状态 [本机]）。
- 单一 lockfile 策略：`pnpm-lock.yaml` 提交；`.gitignore` 已忽略 node_modules、不忽略 lockfile [本机]。

**采用条件 / 不采用条件 / 验证方式**：见 `wp00-decision-proposals.md` P2。

---

## 3. TypeScript 7 与 ESLint / Oxlint / Vitest / VS Code / AI Agent 兼容验证

### 3.1 TS 7 官方事实 [官方]

- 2026-07-08 正式发布，Go 原生移植；官方基准全量构建提速 8–12x（vscode 11.9x、sentry 8.9x、playwright 8.7x 等）；内存占用下降 6%–26%。
- 与 TS 6 的类型检查/CLI 行为兼容：`stableTypeOrdering` 开启且无 `ignoreDeprecations` 时，TS6 能编译的代码在 TS7 中应一致编译。
- **关键限制**："it does not ship with an API. We expect TypeScript 7.1 to ship with a new (and different) API"；"TypeScript 7 does not yet expose a stable programmatic API"。
- 依赖编译器 API 的工具仍需 TS 6：`typescript-eslint`、Volar、Vue/MDX/Astro/Svelte、Angular 模板检查。官方提供 `@typescript/typescript6`（`tsc6`）与 npm alias 并存方案。

### 3.2 逐项验证结论

| 工具 | 结论 | 证据 |
|---|---|---|
| React + JSX 类型检查 | ✅ 预期可用 | [官方] TS7 与 TS6 类型检查兼容；[待验证] 本机实测 → WP-01 |
| Vite 8 + Forge 8 构建 | ✅ 预期可用 | [推断] 转译由 Vite 工具链完成，不依赖 TS Compiler API；[待验证] → WP-01 |
| Oxlint 1.95.0 | ✅ **推荐** | [官方] Oxlint type-aware 后端 `tsgolint` 使用 TS7 Go 实现、`tsrs` 使用 TS7.1 Rust 移植；原生 Rust 实现；873+ 规则，覆盖 React/Vitest/type-aware 规则 |
| ESLint 10.15.0 + typescript-eslint | ❌ 受阻 | [官方] typescript-eslint 依赖 TS Compiler API，TS7 无 API → 需 TS6 |
| Vitest 5.1.2 | ✅ 预期可用 | [推断] Vitest 基于 Vite 转译 TS；[待验证] → WP-01 |
| VS Code | ✅ | [官方] TS7 专用扩展，未来内置；可用命令切换 TS6/TS7 语言服务器 |
| AI 编程 Agent / IDE 诊断跳转 | ⚠️ 待验证 | [官方] TS7 通过新 LSP 支持 IDE；具体 AI 工具支持情况 [待验证] → WP-01 |

### 3.3 关键裁决冲突（不自行解决）

负责人 Q3 规定："若关键工具受阻，则本项目暂用 TS 6 稳定线……禁止为了追求新版本而引入双 TypeScript 版本的长期复杂配置。"
而官方对 TS7 无 API 的解决方式正是双版本并存。本执行工程师的判断是：**若 lint 选 Oxlint（不依赖 TS Compiler API），则核心链路（tsc 类型检查 + Vite 构建 + Vitest + Oxlint）理论上不需要双 TS 版本**，从而同时满足 Q3 的"用 TS7"与"禁止双版本"。但该结论尚未在本机实测，故作为**建议**提交，不冻结。

若后续证实某必需工具依赖 TS Compiler API，按 Q3 回退 TS 6.x 稳定线，并记录迁移条件。

---

## 4. Electron 与 Tauri 产品级对比（不冻结）

| 维度 | Electron 45.5.0 | Tauri 2.12.6 | 证据 |
|---|---|---|---|
| 容器模型 | 捆绑 Chromium + Node | 系统 WebView（Windows 用 Edge WebView2）+ Rust 核心 | [官方] |
| 最小包体 | 较大（含 Chromium） | 最小 <600KB | [官方] Tauri 文档 |
| Windows 开发前置 | Node 工具链 | **Microsoft C++ Build Tools + WebView2 + Rust**（均必需） | [官方] Tauri prerequisites |
| 本机环境匹配 | Node 22 可用作探测；MSVC 未知但非必需 | 需安装 C++ Build Tools 与 Rust → 与"暂不安装大型工具链"冲突 | [本机]+[官方] |
| 前端兼容 | React/TS 原生适配 | 任意前端框架 | [官方] |
| 本地文件 / 任务 / AI 集成 | Node 生态直接可用，utilityProcess 成熟 | Rust 侧实现或插件，需额外学习成本 | [官方]+[推断] |
| IPC | contextIsolation + preload + MessagePort | `invoke` JS↔Rust bindings | [官方] |
| 安全模型 | 渲染沙箱 + 白名单 IPC；每 8 周主版本、支持最近 3 个稳定版 [官方] | Rust 内存安全；主要/次要版本做安全审计 [官方] | [官方] |
| 自动更新 / 安装包 | Forge makers（Windows Squirrel 等）；signed installer 生态成熟 | 自带 updater / MSI（MSI 需 VBSCRIPT 功能，且该功能正被弃用 [官方]） | [官方] |
| 原生模块 | @electron/rebuild 针对 Electron ABI 重建 | Rust crate / sidecar | [官方] |
| 适用边界 | 复杂桌面工作台、需 Node 生态 | 极简包体、Rust 能力、系统 WebView 可接受 | [推断] |

**结论（建议，不冻结）**：Electron 为首选候选，符合负责人 3.3 判断；Tauri 需 WP-01 最小原型比较启动时间、包体、空闲内存、文件操作、任务隔离、插件兼容与开发复杂度。**不得仅凭体积小决定 Tauri** [官方/负责人]。

**采用条件 / 不采用条件 / 验证方式**：见 `wp00-decision-proposals.md` P3。

---

## 5. 画布、SQLite 与后台任务候选

### 5.1 画布候选（WP-02 实测后裁决）

| 候选 | 版本 | 定位 | 许可 | 关键事实 |
|---|---|---|---|---|
| @xyflow/react | 13.0.3 | 节点图 / DOM 交互 | MIT | [官方] 开箱即用的节点、连线、拖拽、缩放；适合工作流与节点编辑；attribution 移除需订阅 Pro（非法律要求） |
| pixi.js | 8.23.0 | 高性能 2D（WebGL/WebGPU） | MIT | [官方] WebGLRenderer "Well supported and stable ✅ Recommended"；WebGPURenderer "🚧 Experimental"，生产建议 WebGL；适合大量视觉对象与缩略图 |
| 混合架构 | — | DOM 控件 + Canvas 渲染视觉对象 | — | [推断] 节点交互用 DOM，大量图块用 PixiJS；需 Canvas Adapter 隔离，避免引擎绑定业务层 |

**测试口径**：强制档 100 / 500 / 1000 节点（WP 编号统一说明），3000 为可选探索档；须覆盖连线、图片缩略图、拖动/框选/缩放/平移、选择、撤销重做；记录视口裁剪、可见节点渲染、按需加载、交互延迟、内存增长。**不得只用静态截图或空节点数量证明性能**[任务书]。

**采用条件 / 不采用条件 / 验证方式**：见 `wp00-decision-proposals.md` P4。

### 5.2 SQLite 驱动与原生模块打包风险

- 主候选：`better-sqlite3` 13.2.0（MIT），同步 API、事务完整、支持 WAL、支持 worker_threads [官方]；Node 引擎 >=22 [npm]。
- [官方] 主流平台/架构提供预编译二进制；安装需匹配当前 Node ABI；Electron 使用不同 ABI，Forge 通过 `@electron/rebuild` 在 start/package 阶段按 Electron 内置 Node 重建原生模块。
- [官方] SQLite WAL：读写并发、单写者；**不支持网络文件系统**；WAL 模式持久化；长读事务阻塞 checkpoint；可能出现 `SQLITE_BUSY`。项目素材库必须放本机 NTFS，不放 SMB/云同步盘。
- [本机] MSVC/Windows SDK：标准路径未发现、环境变量为空；全盘扫描被沙箱拦截，未绕过；状态为"待人工确认"，**不是"确定未安装"**。
- **风险**：若 `@electron/rebuild` 无法找到匹配 Electron 45 ABI 的预编译二进制，可能触发本地编译 → 需 MSVC/Windows SDK → 与"暂不授权安装大型工具链"冲突。WP-03 必须先验证 prebuild 可用性，再提交必要性、磁盘占用与安装方案申请。

**采用条件 / 不采用条件 / 验证方式**：见 `wp00-decision-proposals.md` P5。

### 5.3 后台任务运行位置边界

| 方案 | 定义与边界 | 适用 | 证据 |
|---|---|---|---|
| Electron `utilityProcess` | `utilityProcess.fork()` 创建带 Node 与 MessagePort 的子进程；类似 `child_process.fork` 但基于 Chromium Services API；有 `postMessage`、`kill()`、spawn/exit/error 事件；`error` 事件为 Experimental | **首选**：长任务、不稳定执行、需崩溃隔离、需 Node 能力（文件/网络/SQLite） | [官方] |
| `worker_threads` | 同进程内独立 JS 线程；适合 CPU 密集 JS；可转移 `ArrayBuffer` / 共享 `SharedArrayBuffer`；不适合 I/O 密集；`process.exit()` 只停本线程 | CPU 密集计算（缩略图哈希、图像处理 CPU 部分） | [官方] |
| 独立子进程（`child_process`） | 独立 OS 进程，隔离最强；需自行管理 IPC 与生命周期 | 外部 CLI、第三方工具、需最强隔离 | [推断] + [官方] |
| Tauri sidecar | Tauri 侧的外部进程机制；本项目若选 Electron 则不适用 | 仅 Tauri 路线 | [官方] Tauri docs（对照） |

**建议**：任务运行器统一抽象（Task Runner Adapter），默认 `utilityProcess`，CPU 密集纯计算可下沉 worker_threads；不把长任务放主进程或渲染进程。任务状态机 queued/running/succeeded/failed/cancelled/interrupted 与取消、超时、重试策略由 WP-03 用 Mock 验证。

**采用条件 / 不采用条件 / 验证方式**：见 `wp00-decision-proposals.md` P6。

---

## 6. 许可证清单与商业使用注意

详见 `dependency-license-inventory.md`。摘要：

- 核心候选许可证：MIT（Electron、Forge、Vite、React、plugin-vite、@vitejs/plugin-react、xyflow、PixiJS、better-sqlite3、Zustand、Zod、Vitest、Oxlint、pnpm、MCP SDK）、Apache-2.0（TypeScript 6/7、Playwright）、无 GPL/AGPL 核心依赖 [npm]。
- **商业注意 1**：React Flow / xyflow 为 MIT，允许商用；但官方要求若移除画布 attribution 链接应订阅 Pro——"support expectation, not a legal requirement" [官方]。产品化前由负责人决定订阅或保留。
- **商业注意 2**：OSI 许可只覆盖代码本身；Electron 内置 Chromium 等第三方组件有其自身许可与版权声明，随打包分发需保留 NOTICE（Forge 打包流程处理）。
- **商业注意 3**：所有版本与许可证状态核对于 2026-11-25，引入前必须复查；商业发布前由法务/负责人复核。

---

## 7. 无法验证内容与阻塞项（如实登记）

1. **本机构建/运行未验证**：WP-01 之前未安装 electron/vite/tsc/forge，故"Forge 8 + Vite 8 + TS7 在本机可跑"不是实测结论。
2. **MSVC / Windows SDK 未确认**：标准路径未发现；全盘扫描被沙箱策略拦截，未绕过；不得写成"确定未安装"。未获授权安装。
3. **TS7 对 AI 编程工具诊断/跳转的支持**：只有官方 LSP 声明，具体工具实测待 WP-01。
4. **better-sqlite3 对 Electron 45 ABI 的 prebuild**：未查询具体 prebuild 矩阵，待 WP-03；本机未安装 npm 包。
5. **性能数据**：无。本轮未测量启动时间、内存、包体或画布帧率；不得引用官方基准数字当作本机数据。
6. **Tauri 原型**：未启动，WP-01 未授权。
7. **Git 身份缺失**：global/system/local 均未配置，首次 commit 暂停；不冒用身份。
8. **负责人裁决 Q4 的证据核对**：Online Forge 文档与 release notes 冲突已核实，以 release notes 为准。

---

## 8. 需要负责人裁决的问题

见 `wp00-decision-proposals.md` 第 3 节。最关键三项：

- **Q-A**：TS7 + Oxlint（单 TS 版本）路线是否批准，还是回退 TS6？
- **Q-B**：是否批准将 Node 24.22.3 / pnpm 12.23.0 写入根目录锁定文件（`.nvmrc`、`.node-version`、`packageManager`）？
- **Q-C**：是否批准在后续 WP-03 前，先人工确认 MSVC/Windows SDK 状态；若需要安装，按什么方案申请？

---

## 9. 官方来源清单

见 `compatibility-matrix.md` 第 7 节（21 项来源，访问日期 2026-11-25）。npm 版本均通过 `npm view <pkg> version dist-tags engines license --json` 从 `https://registry.npmjs.org/` 核对。

---

> 本报告不伪造测试结果。WP-00 完成即停止；WP-01 至 WP-05 未经负责人书面放行不得开始。
