# JY-OS · STAGE1 · 正式实施路线图

- 版本：V1（实施规划，DESIGN/PLAN ONLY）
- 日期：2026-12-05
- 项目负责人 / 总架构师：ChatGPT
- 架构基线：`docs/stage1-architecture-design-v1.1.3` @ 冻结依据 `0c1ee08`、正式冻结登记 `d6b2234`
- 调研依据：`JY-OS-Implementation-OSS-Research.md`（同目录）
- **授权边界**：本路线图只做实施规划；**不含**正式功能开发、依赖变更、API/MCP 接入授权。后续开发任务须由负责人逐项授权。

---

## 1. 当前工程真实状态盘点（基于 `d6b2234` 实际源码）

### 1.1 已实现且可实际使用（[已实现]）

| 能力 | 证据位置 | 状态 |
|---|---|---|
| Electron 正式工作台外壳 | `apps/desktop/src/renderer/App.tsx`（45 行）、`components/shell/{Sidebar,Toolbar,ModuleHost,ContextPanel}` | 可运行；中文顶部菜单（`src/main/menu.ts`）；主题/导航折叠/上下文面板偏好（`state/preferences.ts`） |
| 模块注册表与页面解析 | `state/moduleRegistry.ts`、`state/pageResolver.ts`、`pages/registry.ts` | 12 个模块元数据单一来源，导航/面包屑/工作台卡片派生 |
| 工作台首页 | `pages/WorkbenchPage.tsx` | 真实页面，模块入口卡 |
| Canvas 技术体验入口 | `pages/CanvasExperiencePage.tsx`、`src/main/main.ts`（`IPC_OPEN_CANVAS_EXPERIENCE`）、`apps/desktop/canvas-experience/` | 独立窗口加载原型静态产物；真机验证过（见 `apps/desktop/evidence/`）；**是技术体验，不是正式画布** |
| 安全 IPC 底座 | `src/shared/contracts.ts`、`src/preload/preload.ts`、`src/main/main.ts` | **仅 2 个 IPC**：`jyos:ping`、`jyos:open-canvas-experience`；白名单 + sender 校验 + CSP + contextIsolation/sandbox |
| Windows 开发启动器 | `启动 JY-OS.bat`、`scripts/dev-launch.mjs` | 双击启动（Forge）；开发启动版已实测 |
| 设计系统 | `styles/tokens.css`、`components/ui/primitives.tsx` | UI-00 迁移，正式工作台采用 |
| 验证证据 | `apps/desktop/evidence/*.jsonl|mjs|png|md` | 工作台/体验/连线等真机证据（历史 Commit，见 §1.4） |

### 1.2 只有界面/占位、尚未真正实现（[占位]）

`state/moduleRegistry.ts` 中以下模块 `pageKey: 'placeholder'` 且 `status: 'planned'`：

| 模块 | 注册标签 | 现状 |
|---|---|---|
| `canvas` | AI 画布 | **占位**（正式画布未实现） |
| `image` | 图像生成 | 占位 |
| `video` | 视频生成 | 占位 |
| `outfit` | AI 换装 | 占位 |
| `detail` | 详情页创作 | 占位 |
| `agent` | Agent | 占位 |
| `skills` | Skills | 占位 |
| `mcp` | MCP | 占位 |
| `assets` | 资产库 | 占位 |
| `settings` | 设置 | 占位 |

### 1.3 原型级能力（[原型]，冻结，非产品代码）

`prototypes/canvas-engine-spike`（依赖 `@xyflow/react 13.0.3`、`pixi.js 8.23.0`）：
- React Flow / Pixi / Hybrid 三引擎；节点增删移动、缩放拖动、原生 Handle 连线；
- Undo/Redo（`domain/store.ts`）；localStorage 快照保存/恢复；显式 JSON 导入/导出；
- 1080 性能采样与 E2E（`e2e/`、`tests/`）；R2 38/38 与连线修复 6/6（历史 Commit）。
- **不可用为正式产品**：原型 localStorage ≠ 正式持久化；Mock Task ≠ 真实生成；静态产物隔离加载 ≠ 正式画布。

### 1.4 未实现 / 未经验证（严格区分）

- **未实现**：Model/Channel、Provider/Adapter、Task Engine、RequestAttempt/ResultAsset、Asset Manager、创作链、History/Version、SQLite 持久化、费用治理、Agent Runtime/Skill/MCP、消耗统计、正式安装包验证。
- **未经验证**：正式安装包（asar）运行（历史多次 NOT VERIFIED）；R2 性能历史证据对应 `22b0dfd`/`8183dad`，当前 HEAD 未全量重跑（U9）；菜单中文化后未全量重跑画布测试。
- **当前依赖仅 UI 基础**：`apps/desktop/package.json` 只有 `@base-ui/react`、`lucide-react`、`react/react-dom` 与构建工具；**无** React Flow、SQLite、Zod、任务库（符合"未新增依赖"约束）。

### 1.5 现有工程与 V1.1.3 冻结架构的差距

| 冻结架构要求 | 现状 | 差距 |
|---|---|---|
| 正式智能画布（CanvasEngineAdapter + 自有中立模型） | 只有原型 + 技术体验入口 | 大：需在正式 app 新建画布能力与 Adapter |
| 三入口共享 CreationCommandRegistry | 无 | 大 |
| Model N—N Channel + ChannelPricing + ChannelSelection | 无 | 大（全新） |
| Task / RequestAttempt / ResultAsset / Asset / ChainNode | 无 | 大（全新） |
| SQLite + 文件系统持久化 | 无（原型 localStorage） | 大 |
| Agent/Skill/MCP 服从用户选择 | 无（占位） | 大 |
| 安全 IPC 底座 + 16 条产品决策 | 已具备底座，决策已冻结 | 小：按底座扩展受控 IPC |

---

## 2. 成熟开源项目调研与复用建议（摘要，详见调研记录）

| 领域 | 建议采用 | 许可证 | 理由 | 明确排除 |
|---|---|---|---|---|
| 画布引擎 | **@xyflow/react 13.0.3**（原型已验证，保留） | MIT | 内置拖拽/缩放/多选；官方 Minimap/Controls/NodeToolbar/NodeResizer；不重造轮子 | tldraw（生产需商业许可）；重新自研引擎 |
| 一键整理 | **@dagrejs/dagre** | MIT | 成熟有向图布局，商用可行 | elkjs（EPL/GPL 双许可，商用条件待核） |
| 持久化 | **better-sqlite3 v13**（N-API 预构建）+ 文件系统 | MIT | 降低 Electron 45 ABI 风险（U5 缓解，仍须本项目实测） | localStorage 作为正式持久化 |
| Agent/MCP | **@modelcontextprotocol/sdk v1.x** + Zod | MIT | 标准协议、受控 Gateway；本阶段不接真实服务 | 自造 MCP 协议；让 MCP 绕过用户选择 |
| UI | Base UI + Tailwind + lucide（已用） | MIT/ISC | 已集成，不更换 | 重做设计系统 |
| 交互参考 | MinusFlow（React Flow + Electron + AI 画布助手）、DX-OS 截图 | MinusFlow 许可 [待核实]，仅参考 | UX 模式参考，不复制代码 | 照搬未验证后台实现 |

---

## 3. 第一阶段完整模块清单（按依赖分层）

```
[L0 基础层]
  M1 持久化基础设施（SQLite+文件+迁移+备份）
  M2 安全 IPC 扩展（受控 channel + Zod 校验 + 权限矩阵）
  M3 领域数据模型落地（Task/RequestAttempt/ResultAsset/Asset/ChainNode/ChannelSelection）
[L1 能力层]
  M4 Model/Channel 注册与选择（Model N—N Channel、ChannelPricing、官方/中转分组）
  M5 Provider/Adapter 抽象（图片/视频能力接口；不接真实 API）
  M6 Task Engine + RequestAttempt 状态机 + 费用安全
  M7 Asset Manager（导入/缩略图/引用计数）
[L2 画布层]
  M8 正式智能画布（React Flow Adapter + 中立模型 + 空格抓手 + Minimap + dagre 整理）
  M9 三入口共享 CreationCommandRegistry（快捷工具栏/右键菜单/固定创作面板）
  M10 创作结果卡片 + 创作链视图 + 历史版本
[L3 业务层]
  M11 图片生成与编辑
  M12 视频生成
  M13 虚拟试穿 / 电商主图 / 详情页（按 D9 裁决顺序）
  M14 Agent Runtime + Skill + MCP Gateway（服从用户选择）
  M15 消耗统计与费用治理
[L4 交付层]
  M16 Windows 安装包 + 干净环境验收 + 数据备份恢复
```

## 4. 模块依赖关系

```
M1 ──> M3 ──> M4 ──> M5 ──> M6 ──┐
 │                                ├──> M9 ──> M11/M12/M13 ──> M15
 └──> M2 ──> M8 ─────────────────┤
              │                   └──> M14 ──> M9
              └──> M7 ──> M10
M16 依赖以上全部完成并通过门禁
```

硬依赖说明：
- 无 M1/M3 不得实现任何生成能力（否则回到 localStorage/内存态）。
- 无 M4/M5 不得接任何 Provider（用户模型/渠道选择是冻结决策）。
- M8 必须经 Adapter，不直接 import 原型源码（构建期产物隔离维持）。
- M14（Agent）只能调用 M9 的命令，不得自持 Provider 或改 ChannelSelection（ADR-V1.1.3-002/ADR-V1-009）。

---

## 5. 分阶段实施顺序（每阶段须负责人逐项授权后启动）

### 阶段 0：实施前门禁（P0 Gate）
- 目标：消除实施级阻断风险，不动架构。
- 工作：U5 better-sqlite3 v13 在 Electron 45.5.0 的 prebuild/rebuild 实测；D7/U8 安装包验证环境准备；依赖许可证审计（含 attribution/NOTICE 方案）。
- 交付：门禁报告（可复现命令 + 结果）；未通过则停在该阶段。
- 验收：SQLite 在 Electron 可读写/WAL/备份；许可证清单通过；干净 Windows 环境可用。

### 阶段 1：持久化与领域数据底座（M1/M2/M3）
- 依赖：阶段 0 通过。
- 工作：SQLite schema + 迁移脚本（§5 六层关系）；Repository 单写者（Utility Process）；受控 IPC 扩展；Task/RequestAttempt/ResultAsset/Asset/ChainNode/ChannelSelection 实体与状态机。
- 交付：数据层 + 单元测试 + 迁移/备份/恢复测试。
- 验收：状态机迁移、部分成功/重试、引用计数删除、异常退出恢复测试通过；IPC 白名单无越权。

### 阶段 2：模型渠道与任务引擎（M4/M5/M6）
- 依赖：阶段 1。
- 前置：**D2/U1/U2/U3/U4/U12 协议资料到位**（否则只做抽象，不接真实服务）。
- 工作：Model/Channel/Availability/ChannelPricing/ChannelSelection；Official/Relay Adapter 抽象（Relay baseUrl 固定 `https://api.jingyin.online/`）；Task Engine + RequestAttempt + 幂等/费用未知处理（**U11 未核实，按不支持降级**）。
- 交付：模型渠道选择 UI 逻辑 + Provider 接口（Mock 实现）+ 费用安全测试。
- 验收：模型→渠道过滤、官方/中转分组、选择锁定、禁止静默切换、跨渠道授权、多结果部分成功重试——全部通过；**不接入真实 API**。

### 阶段 3：画布与创作命令层（M7/M8/M9/M10）
- 依赖：阶段 1/2。
- 工作：CanvasEngineAdapter（复用原型验证结论）+ 正式画布（自由摆放、空格抓手、Minimap、dagre 一键整理）；三入口共享 CreationCommandRegistry；Asset Manager；结果卡片与创作链视图。
- 交付：可用正式画布 + 命令注册表 + 素材/结果/创作链数据贯通。
- 验收：Windows 本机真机操作——缩放/拖动/节点操作/撤销重做/空格抓手/整理/小地图；三入口调用同一命令；结果独立释放与继续创作；**Windows 本机真机**通过。

### 阶段 4：核心创作能力（M11/M12/M13）
- 依赖：阶段 3。
- 工作：图片生成/编辑 → 视频生成 → 试穿/主图/详情页（具体顺序依 D9 裁决）；延续 A/B/C 创作链；结果预览/比较/删除/释放/继续创作。
- 前置：真实 Provider 接入需负责人另行授权（D2 资料 + 接入授权）。
- 交付：各创作能力的命令 + 结果生命周期。
- 验收：真实任务的 RequestAttempt/ResultAsset 记录正确；费用/渠道/状态审计完整；失败/取消/部分成功符合冻结数据关系。

### 阶段 5：Agent、Skill、MCP 与费用治理（M14/M15）
- 依赖：阶段 3/4。
- 工作：Agent Runtime（服从用户选择）、Skill 注册、MCP Gateway（隔离+授权+审计）；消耗统计与费用治理；对话删除/重启/继续。
- 交付：Agent 面板（可收起、与画布上下文联动）+ 消耗统计入口。
- 验收：Agent 不改 ChannelSelection；无静默切换；调用可追溯；**不接入真实 MCP Server**。

### 阶段 6：正式交付（M16）
- 依赖：阶段 1-5 全部通过。
- 工作：Forge 打包；干净 Windows 环境安装/首次启动/数据保留/升级；备份恢复；证据归档。
- 交付：安装包 + 验收报告 + 已知问题清单。
- 验收：安装包真机通过（D7/U8 关闭需负责人裁决）；四类证据齐备（自动化/本机真机/负责人验收/安装包）。

---

## 6. 每阶段交付物与验收标准（汇总表）

| 阶段 | 交付物 | 验收标准 | 证据类型 |
|---|---|---|---|
| 0 | 门禁报告 | SQLite+Electron 实测通过；许可证清单通过；干净环境可用 | 本机实测 + 官方资料 |
| 1 | 数据层 + 迁移/备份 | 状态机/引用计数/恢复测试通过；IPC 无越权 | 自动化 |
| 2 | 模型渠道 + Task Engine（Mock） | 选择与锁定正确；禁止静默切换；费用安全；无真实 API | 自动化 + 本机真机 |
| 3 | 正式画布 + 三入口 | 画布交互/整理/小地图/结果生命周期通过 | 本机真机 + 负责人验收 |
| 4 | 创作能力 | 任务/结果/创作链数据正确；审计完整 | 自动化 + 真机 |
| 5 | Agent + 费用 | 用户选择不被绕过；消耗统计准确 | 自动化 + 负责人验收 |
| 6 | 安装包 | 干净环境安装/启动/升级/备份通过 | 安装包测试 |

## 7. Windows 真机测试与安装包验收方案

- 沿用四类证据门禁（ADR-V1-010）：① 自动化测试；② Windows 本机真机测试；③ 负责人实际操作验收；④ 正式安装包测试；**互不替代**。
- 真机环境：干净 Windows 用户环境（非开发机）；记录 OS 版本、屏幕分辨率、操作步骤、原始结果（日志/截图）。
- 画布真机：缩放/拖动/空格抓手/节点增删移动/连线/一键整理/小地图/视频预览；1080 样本按影响范围重跑（U9）。
- 安装包验收：Forge make 产出 → 干净环境安装 → 首次启动/数据目录创建/偏好保存/退出重启数据保留 → 迁移/备份恢复 → 卸载；D7/U8 未关闭前不得宣称"安装包已验证"。

## 8. 主要风险与未决事项依赖

| 未决项 | 影响阶段 | 处理建议（不擅自决定） |
|---|---|---|
| D2/U1/U2/U3/U4/U12（中转站协议/模型/路由） | 阶段 2 真实接入 | 资料到位前只做 Adapter 抽象；请负责人提供或授权调研 |
| U11（幂等/任务查询） | 阶段 2 费用安全 | 按"不支持"降级（收费未知不重发 + 用户确认）；不假定支持 |
| D3/D4/D10/U10（价格/分池来源） | 阶段 2/5 费用展示 | 元数据带 source/updatedAt/trustStatus；来源待负责人裁决 |
| D5（技术体验入口下线） | 阶段 3 UI | 现阶段保留；下线时间由负责人决定（ADR-V1-011 限定） |
| D11（多结果展示） | 阶段 3 结果卡片 | 数据关系已冻结，只定 UI 成组呈现；待负责人裁决 |
| D13（创作链导出格式） | 阶段 4/6 交付 | 保持待决，不擅自选格式 |
| D7/U8/U9（安装包/测试覆盖） | 阶段 0/6 | 环境准备与按影响范围重跑；未验证前不宣称通过 |
| D9（业务能力优先级） | 阶段 4 顺序 | 建议图片先；由负责人裁决 |

全部 D/U/R 保持原状态，本路线图**未关闭任何一项**。

## 9. 最终正式产品交付标准

1. 架构与实现一致：符合 V1.1.3 冻结的六层数据关系与 26 条 Accepted ADR；变更须走 ADR。
2. 核心流程可走通：工作台 → 智能无限画布 → 导入素材 → 三入口创作 → 模型/渠道选择 → 任务 → 结果 → 继续创作 → 创作链保存恢复。
3. 决策落实：16 条产品决策全部体现；用户渠道选择锁定、禁止静默切换、Agent 不绕过。
4. 质量门禁：四类证据齐备；自动化测试、Windows 真机、负责人验收、安装包测试均通过。
5. 数据安全：凭证安全存储、日志脱敏、无明文密钥；备份恢复可用。
6. 交付物：安装包 + 验收报告 + 已知问题清单 + 证据归档；D/U/R 状态如实列明。

---

## 10. 停止点与授权边界

本路线图为实施规划，**未进行任何正式功能开发、未新增依赖、未接入真实 API/MCP、未修改冻结架构与 ADR、未修改 main**。每个阶段的开发都需负责人逐项授权。路线图审核通过后，不自动获得任何开发权限。

**状态：路线图交付，等待 ChatGPT 项目负责人审核。**
