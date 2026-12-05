# JY-OS 实施路线图 · 成熟开源项目调研依据

- 用途：为《JY-OS STAGE1 正式实施路线图》提供可核查的开源项目依据与项目地址。
- 日期：2026-12-05
- 性质：只读调研记录（Web 检索 + 本地仓库事实），**未修改任何依赖/锁文件、未接入真实服务**。
- 证据类型标记：[官方资料] / [本地仓库事实] / [第三方资料] / [待核实]

---

## 1. 画布引擎

| 项目 | 版本/地址 | 许可证 | 关键事实 | 证据 |
|---|---|---|---|---|
| **@xyflow/react（React Flow）** | 13.0.3；https://reactflow.dev ；https://github.com/xyflow/xyflow | **MIT** | 内置节点拖拽/缩放/平移/多选/增删；提供 Background、**Minimap**、Controls、Panel、**NodeToolbar**、**NodeResizer**；每周安装量千万级，持续维护；attribution 移除需 Pro 订阅（支持期望，非法律义务）。移除 attribution 的商业决策属负责人/法务，不在本任务决定。 | [官方资料] reactflow.dev 首页 + attribution 页（2026-12-05 检索） |
| **本地已有基础** | `prototypes/canvas-engine-spike/package.json`：@xyflow/react 13.0.3 + pixi.js 8.23.0 | — | 正式 app 依赖中**尚无** React Flow；仅在冻结原型中。原型已验证原生 Handle 连线（负责人真机确认）。 | [本地仓库事实] |
| **@dagrejs/dagre** | 3.1.x；https://github.com/dagrejs/dagre | MIT | 有向图自动布局，React Flow 官方示例常用；许可证 MIT，闭源商用可行（保留声明）。用于"一键整理画布"。 | [官方资料] GitHub LICENSE + [第三方资料] 多个第三方许可清单 |
| **elkjs** | https://github.com/kieler/elkjs | EPL-2.0 或 GPL-3.0-or-later（双许可） | 更强的布局能力，但许可证为 **EPL/GPL 双许可**，商用条件需单独核查；**本路线图不作为首选**，仅在 dagre 不足时另行评估。 | [第三方资料] 许可登记表（2026-12-05 检索）；[待核实] 商用条件 |
| **tldraw** | https://tldraw.dev/community/license | **tldraw license（source-available，非 MIT/Apache）** | 官方明示：生产环境必须 license key（trial 100 天 / commercial / hobby）；hobby 保留水印；SDK 不是开源许可证。"Starter Kit 为 MIT"不等于 SDK MIT。**结论：排除，不采用**（与既有 ADR-V1 调研一致）。 | [官方资料] tldraw.dev/community/license + license-key 页（2026-12-05 检索） |

## 2. Agent / 画布联动参考

| 项目 | 地址 | 许可证 | 参考价值 | 证据 |
|---|---|---|---|---|
| **MinusFlow** | https://github.com/minus-ai/minus-flow | [待核实]（README 未明确标注） | 节点式 AI 多模态创作桌面应用：React 18 + Vite + **React Flow** + Electron + Zustand；内置 MinusClaw AI 助手（对话式操控画布、管理任务）、Skill & Agent、生成历史侧栏、批量生成、多模型。**仅作 UX/交互模式参考，不复制代码、不作为依赖**。 | [官方资料] 项目 README（2026-12-05 检索） |
| **tldraw Agent Starter Kit** | https://tldraw.dev（Starter Kit） | Kit MIT，**SDK 非 MIT** | 展示"Agent 通过结构化动作操作画布"的模式；因 SDK 许可问题不采用其 SDK，仅参考交互思路。 | [官方资料] tldraw 文档 + [第三方资料] |
| **DX-OS 截图与说明** | 负责人提供的实际界面截图/交互说明（本任务正文描述） | — | 交互要点：顶部 Agent 点击才展开右侧助手面板、可收起、右侧三个入口（一键整理 / 收起小地图 / 消耗统计）、Agent 理解画布上下文。**仅作产品交互参考，不照搬未经验证的后台实现**。 | [负责人输入] 本任务书 §3.3；[待核实] 后台实现 |

## 3. 持久化与任务

| 项目 | 地址 | 许可证 | 关键事实 | 证据 |
|---|---|---|---|---|
| **better-sqlite3** | https://github.com/WiseLibs/better-sqlite3 | MIT | **v13 提供 N-API 预构建二进制**，可在 Electron 与 Node 间共用，避免 Electron ABI 重编译；多项目实践（Cherry Studio 45.2.2 + better-sqlite3 13.0.3）证实 Electron 45 兼容；v12 在 Electron 45 因 V8 API 移除编译失败。**JY-OS U5 风险缓解依据**，但仍须本项目实测，不写成已验证。 | [第三方资料] Cherry Studio PR #23548、Kudu PR #555、OpenCoworkAI PR #96（2026-12-05 检索） |
| **Electron 45.5.0** | https://electronjs.org | MIT | 项目已采用；`safeStorage` 异步 API（同步 API Electron 46 移除）。 | [本地仓库事实] package.json + [官方资料] AGENTS.md §5.10 |
| **@modelcontextprotocol/sdk** | https://github.com/modelcontextprotocol/typescript-sdk | MIT | MCP TypeScript SDK；v1.x 为生产推荐（v2 pre-alpha）；split packages `@modelcontextprotocol/server`/`client`；配合 Zod v4。**仅作 MCP Gateway 协议层参考，本任务不接入真实 MCP**。 | [官方资料] SDK README（2026-12-05 检索） |
| **Zod** | https://github.com/colinhacks/zod | MIT | IPC 参数校验、外部响应校验（架构已选）。 | [官方资料] 项目许可 + [现有文档] Technology-Selection |

## 4. 调研结论（用于路线图）

1. **画布引擎不重造**：保留 React Flow 13.0.3（MIT），把原型验证过的 Handle 连线与 CanvasEngineAdapter 迁移到正式 app；Minimap/NodeToolbar/NodeResizer 用官方组件；"一键整理"用 dagre（MIT），elkjs 因 EPL/GPL 商用条件不作为首选；tldraw 因生产许可排除。
2. **Agent 联动按冻结架构实现**：顶部 Agent 入口 + 可收起右侧面板 + 右下三入口为 UX 参考；实现走 CreationCommandRegistry + Task Engine + 用户模型/渠道选择，不照搬任何未验证后台。
3. **持久化实现路径更清晰**：better-sqlite3 v13 的 N-API 预构建显著降低 U5（Electron 45 ABI）风险，但仍列为实施阶段 P0 验证门禁。
4. **许可证风险可控**：核心候选均为 MIT/ISC；需保留 attribution/NOTICE；tldraw、elkjs 明确排除或待核。

---

**状态：调研记录完成，供路线图引用；不构成依赖变更或开发授权。**
