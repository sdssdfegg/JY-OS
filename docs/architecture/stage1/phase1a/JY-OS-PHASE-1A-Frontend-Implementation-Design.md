# JY-OS · STAGE1 · PHASE-1A 前端产品体验实施设计方案

- 文档性质：**设计方案（非代码开发、非依赖变更）**
- 目标分支：`docs/phase-1a-frontend-design`（独立设计分支，基于后端终审 Commit）
- 设计基线：`309697682083df1e3c2eb41aac914bff23ecd715`（PHASE-1 后端封口终审 Commit）
- 日期：2026-12-05
- 状态：**提交负责人审核**；本文档不授权代码开发、依赖变更或 PHASE-1B

> 证据纪律：本文所有结论标注证据类型——[仓库实测]（本轮亲自核验源码/命令）、[冻结架构]（V1.1.3 文档/已接受 ADR）、[技术验证]（UI-04-TECH 报告）、[本设计]（提案，未实施）、[待决策]（需负责人裁决）。**不把方案写成已实现，不把未验证引擎定为生产方案。**

---

## 0. 基线核验结果（本轮实测）

### 0.1 远端与分支
- `git fetch --all --prune` 完成；`origin/feat/phase-1-persistence-foundation` = `3096976` = 本地 HEAD（一致）；工作区无已跟踪改动。
- PHASE-1 后端正式封口于 `3096976`；`main` = `44127a3`（未动，不合并）。
- 设计文档建在独立分支 `docs/phase-1a-frontend-design`，**未改任何应用代码/依赖**。

### 0.2 当前 Electron 工作台与页面入口 [仓库实测]
- 入口：`apps/desktop/src/renderer/main.tsx` → `App.tsx`；`App` 为 Shell：左侧 `Sidebar`、顶部 `Toolbar`、主区 `ModuleHost`、可选右侧 `ContextPanel`。
- 页面注册：`pages/registry.ts` 显式静态映射——`workbench`（WorkbenchPage）、`placeholder`（PlaceholderPage）、`canvas-experience`（CanvasExperiencePage）。
- 主题/导航/上下文偏好：`state/preferences.ts`（持久化），`state/navigation.ts`/`moduleRegistry.ts`/`pageResolver.ts`。
- 现有 12 个模块定义中：`canvas`、`image`、`video`、`outfit`、`detail`、`agent`、`skills`、`mcp`、`assets`、`settings` 均为 `pageKey:'placeholder'`；仅 `workbench` 与 `canvas-experience` 有真实页面。

### 0.3 现有画布实现与交互 [仓库实测]
- **主工作台内没有正式画布**：`canvas` 模块指向 PlaceholderPage。
- `canvas-experience` 是**隔离技术体验入口**：`CanvasExperiencePage` 仅一个「打开 Canvas 技术体验」按钮，通过 `window.jyosDesktop.openCanvasExperience()` 在**独立安全 BrowserWindow**加载 `apps/desktop/canvas-experience/index.html`（构建期生成的静态产物）。
- 原型源码在 `prototypes/canvas-engine-spike/`，**不作为 apps/desktop 运行时依赖**（冻结架构明确禁止），仅作验证证据与构建期输入。
- 技术验证报告 `docs/architecture/stage1/research/UI-04-TECH-Canvas-Engine-Validation-Report.md`：A(React Flow)/B(PixiJS)/C(DOM+Pixi 混合) 三路线共同交互与 Windows 自动化 **PASS**，但 **负责人 R1 实机性能证据 `NOT RUN`**，报告结论为「完成待验收、不足以冻结生产引擎」，候选建议 XYFlow/Hybrid 保留、纯 PixiJS 高风险——**非最终裁决**。

### 0.4 模块注册与侧栏结构 [仓库实测]
- `MODULE_GROUP_DEFINITIONS`：workspace(工作区)、creation(创作工具)、intelligence(智能与扩展)、resources(资源)；`MODULE_DEFINITIONS` 12 项，导航 kind 为 `group` 或 `settings`。
- `Sidebar` 支持折叠、分组、Tooltip（`@base-ui/react/tooltip`）、`data-testid` 完整；`Toolbar` 有面包屑、主题切换、上下文面板开关。
- 组件原语 `primitives.tsx`：`Button`（variant/size/icon/loading）、`IconButton`、`Badge`；视觉 tokens 完备（`--jy-*` 色彩/间距/圆角/阴影/字号/动效）。
- 设计令牌与组件体系可**直接复用**，无需重写 Shell。

### 0.5 Agent 入口及弹出方式 [仓库实测]
- 当前 `agent` 是侧栏一个普通导航项（`icon: Bot`，`status: planned`），点击跳 `placeholder`，**没有弹出面板、没有画布上下文联动**。
- 任务书要求的「顶部 Agent 点击弹出/收起/与画布联动」是**新增交互设计**（见 §3）。

### 0.6 依赖与可复用代码 [仓库实测]
- 正式 app 依赖：`react 19.3.1`、`react-dom 19.3.1`、`@base-ui/react 1.9.0`、`lucide-react 1.81.0`、`tailwindcss 4.3.5`、`vite 8.3.8`；**无画布引擎依赖、无 dagre、无 React Flow**。
- 可复用：`Sidebar`/`Toolbar`/`ContextPanel`/`ModuleHost`/`primitives`/design tokens/主题与持久化/`registry` 模式/UI-03 模块框架验证脚本。
- 画布领域代码（CanvasDocument/Node/Edge/Adapter/Fixture）存在于**隔离原型**，可迁移到正式层的**设计思路**与已验证的 Adapter 边界，但**不得直接 import 原型源码为运行时依赖**。

### 0.7 冻结架构与后端衔接依据 [冻结架构]
- V1.1.3 冻结文档：`JY-OS-Product-Architecture-V1.md`、`JY-OS-Canvas-Architecture-V1.md`、`JY-OS-Model-Channel-Architecture-V1.md`、`JY-OS-Creative-Continuity-V1.md`、`JY-OS-Data-Task-Architecture-V1.md`、`JY-OS-Agent-Skill-MCP-Architecture-V1.md`。
- 已接受 ADR（26 条 Accepted，见 `JY-OS-ADR-Acceptance-Registration-Report.md`）：ADR-V1-002「React Flow 底座 + Adapter 隔离」Accepted；ADR-V1-005「官方/非官方统一中转站」等；ADR-V1.1-005「Renderer 无执行权限」Accepted。
- PHASE-0 门禁：SQLite+Electron 45.5.0/N-API 预构建实测 PASS；PHASE-1 后端底座（`3096976` 封口）：六实体持久化 + 单写者 Worker + 安全 IPC + R1/R2 修复，全部 PASS。

---

## 1. 工作台整体布局与视觉设计 [本设计]

### 1.1 布局（渐进改造现有 Shell，不推倒重做）
```
┌──────────────────────────────────────────────────────────────┐
│ Sidebar   │ Toolbar(面包屑/标题 · [新增]顶部Agent触发 · 主题/面板) │
│ (保留折叠) ├──────────────────────────────────────────────────┤
│ 工作区     │                                                  │
│ 创作工具   │           智能无限画布（核心主区）                 │
│  ·AI画布★ │           [React Flow 底座 + CanvasEngineAdapter]  │
│  ·图像/视频│           · 素材节点(图片/视频/文字/参考)           │
│ 智能与扩展 │           · 可选输入引用连线（非工作流执行）         │
│  ·Agent   │           · 空格+左键抓手 / 滚轮缩放 / 中键平移      │
│ 资源       │                                    ┌───────────┐ │
│  ·资产库   │                                    │右下角三入口│ │
│           │                                    │整理/小地图/│ │
│           │                                    │消耗统计   │ │
│           ├────────────────────────────────────┴───────────┤ │
│           │ 固定创作面板（右侧常驻，可用 ContextPanel 机制扩展） │
│           └──────────────────────────────────────────────────┘
│           [浮动] 素材快捷工具栏 · 右键菜单 · Agent 弹出面板      │
└──────────────────────────────────────────────────────────────┘
```
- 保留现有 Shell 的 Sidebar/Toolbar/ModuleHost/ContextPanel 与 design tokens；`canvas` 模块从 `placeholder` 升级为真实画布页面（新增 pageKey `canvas` → `CanvasPage`）。
- 视觉：沿用 `--jy-*` 令牌；画布区用中性网格背景，节点卡片用 `--jy-surface` + `--jy-shadow-1`，选中态 `--jy-focus-ring`；深浅主题由现有 `usePreferences` 驱动。

### 1.2 渐进改造边界
- 保留：`workbench` 入口卡片、`canvas-experience` 技术体验入口（按 ADR-V1-011 现阶段保留）、启动器、中文菜单、UI-01/03/04 既有页面与测试。
- 新增：正式 `CanvasPage`、Agent 弹出层、创作面板、快捷工具栏/右键菜单、右下三入口、Mock 层。
- 不删：技术体验入口/原型证据；不把原型当正式画布。

---

## 2. 智能画布主区域与素材交互 [本设计]

### 2.1 引擎策略（遵守「不得把未验证引擎定为生产方案」）
- **架构方向（冻结已定）**：ADR-V1-002 React Flow 底座 + `CanvasEngineAdapter` 隔离；领域模型（CanvasDocument/Node/Edge/Viewport）为唯一数据源，**不持久化 React Flow 内部对象**。
- **生产引擎冻结状态 [待决策]**：UI-04-TECH 报告为「完成待验收、R1 实机 NOT RUN」。本设计以 **React Flow 为主实现候选**（Accepted ADR + 自动化三路线表现），但明确：**最终生产引擎须负责人 R1 实机/架构评审确认**；通过 Adapter 保证可替换，不因选型阻塞其它前端能力建设。
- 编排/布局（dagre）仅作**可选布局工具**，不属于本阶段依赖，列入后续评估（见 §10）。

### 2.2 画布能力（冻结架构 [冻结架构] + 原型已验证 [技术验证]）
- 无限平移/缩放（滚轮、中键保留）+ **空格+左键抓手平移**（见 §11 UX 要求）；自由节点摆放、六类节点注册表（image/video/text/reference/group/agent-task）。
- 单选/多选/框选、拖动、尺寸调整、Delete、Ctrl+Z/Y（一次拖动合并一个 Undo）、键盘可达性（Tab/Enter/Delete）。
- 素材节点以 `Asset ID` 引用素材；生成结果可附带 `resultAssetId` 追溯；**删除节点不删 Asset**（引用计数由后端 P0-3 保障）。
- 连线仅表达可选输入引用/创作来源，**不触发执行、不做工作流引擎**（冻结核心定位）。

### 2.3 素材交互
- 导入：本地文件（图片/视频/文字/参考）经后端 `assetWrite` 受控写入 → 生成 Asset → 落为画布节点（Mock 阶段走本地封装）。
- 操作：选中素材 → 浮动快捷工具栏 / 右键菜单 / 创作面板三入口；多素材组合创作（选区即上下文，不要求连线）。

---

## 3. 顶部 Agent 点击弹出 / 收起 / 画布上下文联动 [本设计]

### 3.1 触发与形态
- 在 `Toolbar` 新增固定 **Agent 触发按钮**（lucide `Bot`，`data-testid="agent-toggle"`）；点击弹出浮动面板（`AgentPopover`），**不占据画布主区**，默认收起。
- 收起方式：再次点击按钮、点面板外、Esc；面板位置锚定 Toolbar 按钮下方，宽度自适应，最大高度限视口。
- 保留侧栏 `agent` 导航项（现阶段仍 planned）不冲突；顶部入口是「按需对话」，侧栏是将来的「Agent 工作区」。

### 3.2 与画布上下文联动 [冻结架构约束]
- 面板可读取**只读**画布上下文：当前选中素材（Asset ID/类型）、当前 Task/ChannelSelection 快照（用于生成时继承用户选择）；**不获得执行/改渠道权限**（ADR-V1.1-005、Agent 文档 §1）。
- Agent 生成能力须继承用户当前选择的 model/channel（`selectedBy: agent`）；Agent 判断需换渠道时**只提示用户确认，不自动切换**（决策 14）。
- 独立对话（Agent 文档 §6）与画布创作流并行；Agent 结果以标准 Asset/Task 形式进入数据层，可由用户「释放到画布」。
- Mock 阶段：Agent 面板用本地脚本化对话 + 建议动作，不接真实模型/API。

---

## 4. 素材快捷工具栏与右键菜单 [本设计]

### 4.1 三入口共享命令层（冻结强制 [冻结架构]）
- 建立 `CreationCommandRegistry`（Renderer 声明层）：命令定义 + Zod 参数 schema + `canExecute(context)`；**不含执行权限**。快捷工具栏、右键菜单、创作面板三入口只触发同一命令集，**不允许三套业务逻辑**。
- 实际执行在 Main/Utility Process 经白名单 IPC → Domain Service → Task Engine（PHASE-1A 只做声明层与 Mock，不接真实执行）。

### 4.2 快捷工具栏
- 选中素材时在其附近浮出，展示最常用 3–5 命令（如：生成变体 / 高清 / 换场景 / 继续创作）；未选素材不显示。
- 命令可用性由 `canExecute` 统一判定（如「未选素材时生成变体不可用」），不可用时禁用并给出原因 tooltip。

### 4.3 右键菜单
- 按选中对象类型动态过滤完整命令集（画布空白处 / 节点 / 连线 / 多选取）；键盘可达（右键键 `ContextMenu` 或 Shift+F10）。
- 使用 `@base-ui/react`  menu 原语（如项目已用 tooltip，menu 属同库能力，需负责人确认新增该组件用法——本阶段不新增依赖）。

---

## 5. 创作面板与模型/渠道选择界面 [本设计]

### 5.1 创作面板（右侧常驻，复用 ContextPanel 机制）
- 分区：当前选中（类型/缩略图/来源）、生成参数、模型与渠道、任务进度、历史版本入口。
- 复用现有 `ContextPanel` 容器与 design tokens，扩展内容组件；面板开闭沿用 `contextOpen` 偏好。

### 5.2 模型/渠道选择（严格遵循冻结 [冻结架构]）
- 两步选择：先选 Model → 再选该模型可用 Channel（官方直连 / 中转站逻辑渠道分别展示）；用户点选即锁定 `ChannelSelection(isInitial=true, locked=true)`。
- 跨渠道切换：弹确认框 → 用户明确同意 → 后端新增一条 ChannelSelection（带授权信息），**不覆盖初始选择**；UI 展示「当前选择快照」仅作展示，历史以 ChannelSelection 列表为准。
- Agent 不得自动切换：面板对 Agent 来源的请求显示「需用户确认」，禁用自动 switchChannel。
- 字段来源纪律：Model/Channel 清单与价格为 [待核实]，Mock 用**明确标注为示例**的静态数据，不编造真实价格/渠道。

---

## 6. 图片/视频/文字结果展示、比较与继续创作 [本设计]

- 结果卡片组件 `ResultCard`：缩略图/预览（image）、播放器占位（video）、文本预览（text），状态徽标（pending/succeeded/failed/cancelled，对应后端 ResultStatus）。
- 操作：预览 / 与历史比较（并排 diff 视图）/ 删除 / 释放到画布（生成 Asset 节点）/ 继续创作（以该结果为输入新建 Task+ChainNode）。
- 部分成功：一个 Task 多 ResultAsset，成功/失败独立展示；失败结果保留审计记录，重试产生**新 ResultAsset ID**，仍归原 Task+ChainNode（后端 R1/R2 已保障关联）。
- Mock 阶段：用本地示例资源与状态机模拟进度/成功/失败/重试；不接真实生成 API。

---

## 7. 右下角三个入口 [本设计 · 待决策]

> 这三项来自任务书产品要求，V1.1.3 冻结文档**未定义具体规则**；本设计只做 UI 形态提案，**不创造业务规则**，语义需负责人确认。

- **一键整理画布**：自动布局（排列/对齐/分组整理）入口；基于可选布局算法（dagre 等，后续评估），Mock 阶段提供可视化整理动画；**不改变领域数据与 Asset 引用**。
- **小地图收起/展开**：canvas minimap 控件，切换显示/隐藏；状态本地持久化，不写后端。
- **消耗统计**：展示任务/结果的消耗汇总视图入口；冻结架构中消耗统计为 [待核实] 数据（成本可得性依赖 Provider），Mock 用示例数据并标注，正式数据来源与权限 [待决策]。

---

## 8. 前端组件划分与数据流 [本设计]

### 8.1 组件树（新增部分）
```
CanvasPage
├─ CanvasEngineAdapter           // 隔离引擎；对外暴露中立领域命令/事件
│  └─ ReactFlowCanvas            // 候选实现（未冻结生产）
├─ CanvasToolbarOverlay          // 画布内浮动工具
├─ AssetQuickBar                 // 素材旁快捷工具栏
├─ CanvasContextMenu             // 右键菜单
├─ CreationPanel                 // 固定创作面板（右侧）
│  ├─ ModelChannelSelector
│  ├─ GenerationParams
│  └─ TaskProgress / History
├─ ResultCard / ResultCompare
├─ AgentPopover                  // 顶部触发，按需弹出
└─ CanvasDock                    // 右下三入口
   ├─ TidyCanvasButton
   ├─ MinimapToggle
   └─ CostStatsEntry
```

### 8.2 数据流（单向）
```
[Renderer]
 UI 事件 → CreationCommandRegistry(声明+Zod校验+canExecute)
         → CommandExecutor(接口)
              ├─ MockExecutor（PHASE-1A，独立封装、可替换）
              └─ IpcExecutor（未来：window.jyosDesktop 固定业务 IPC）
                    → Main/Worker → Domain Service → Task Engine
 领域状态 Store（CanvasDocument/Selection/Viewport/Task）
   ← 引擎事件经 Adapter 回写（不持有 RF/Pixi 内部对象）
[持久化] 通过 PHASE-1 后端 repoCall / assetWrite 等固定方法（未来接入）
```
- 关键边界：Renderer 不执行创作、不改渠道、不直连 DB/API（冻结 ADR-V1.1-005）。
- Adapter 契约：输入中立命令（addNode/moveNode/select/link/undo/viewport），输出中立事件（selectionChanged/nodesChanged/viewportChanged）；引擎替换只需改 Adapter 实现。

---

## 9. Mock 数据与未来正式接口的数据契约 [本设计]

### 9.1 Mock 独立封装原则
- 所有 Mock 集中在 `src/renderer/mocks/`（或 `data/mock/`）独立模块，实现统一 `CommandExecutor` 接口；通过依赖注入切换 Mock/Ipc，**未来替换正式接口不改 UI 组件**。
- Mock 数据带 `__mock: true` 标记与来源标注；示例资源明确「示例」，不冒充真实项目/价格。

### 9.2 与 PHASE-1 后端契约对齐（[仓库实测] 已封口能力）
- 后端已提供固定 IPC：`dbHealth`、`repoCall`（23 方法白名单：createTask/getTask/listTasks/createChainNode/createAsset/createResultAsset/listResultsByTask/createChannelSelection/listSelections/createRequestAttempt/linkAttemptResult 等）、`assetWrite/read/delete`、`backup/restore`。
- Mock 的实体形状与后端对齐：`Task{taskId,type,status,progress,resultCount,expectedCount,retryCount,...}`、`Asset{id,kind,source,fileRef,...}`、`ResultAsset{resultId,taskId,assetId,chainNodeId,status,...}`、`ChannelSelection{selectionId,taskId,modelId,channelId,isInitial,locked,...}`、`RequestAttempt{attemptId,selectionId,modelId,channelId,requestStage,costStatus,...}`。
- 未来正式接口扩展点 [待决策]：PHASE-1 后端目前是**通用 Repository IPC**，没有「领域服务命令」通道（如 submitCreationCommand / switchChannel / agentChat）。PHASE-1A 的 `CommandExecutor` 契约预留这些高层方法，正式化时由后端新增受控 IPC（**本阶段不授权后端改动**）。

### 9.3 Mock 契约清单（接口签名层）
```
CommandExecutor {
  listModels(): Promise<Model[]>;              // 示例清单
  listChannels(modelId): Promise<Channel[]>;
  selectChannel(req): Promise<ChannelSelection>;
  submitCreation(req): Promise<Task>;          // 三入口共用
  getTask(taskId): Promise<Task | undefined>;
  listResults(taskId): Promise<ResultAsset[]>;
  retryResult(resultId): Promise<ResultAsset>; // 新 ID
  agentChat(req): Promise<AgentReply>;         // Mock 脚本化
  tidyCanvas(doc): Promise<CanvasDocument>;
  getCostSummary(): Promise<CostSummary>;      // 示例数据
}
```
- 每个方法返回结构与后端实体/未来 IPC 结果形状一致；错误返回 `{ok:false, reason}` 风格，避免敏感信息。

---

## 10. 成熟开源组件复用评估（尤其画布引擎）[本设计 + 技术验证]

| 候选 | 证据 | 评估 | 决策状态 |
|---|---|---|---|
| `@xyflow/react`（React Flow） | ADR-V1-002 Accepted；UI-04-TECH 三路线共同交互 PASS、Windows 自动化 PASS、Hosted Runner 帧间隔最低；原型 Handle 连线负责人真机确认 | **主实现候选**：节点/边/选择/视口基础成熟，Adapter 隔离领域模型；富文本/焦点由 DOM 承担 | 架构底座已 Accepted；**生产引擎冻结待负责人 R1 实机/评审**（报告非最终裁决） |
| PixiJS（纯） | 技术验证 PASS 共同交互，但 Hosted Runner 帧间隔 73–111ms、长帧高、成本高 | **高风险候选**，不作为本阶段主线；保留证据 | 不淘汰、不采用（待负责人） |
| DOM + PixiJS Hybrid | 技术验证 PASS，1000 节点长帧上升，坐标/事件协调成本高 | 备选；如 R1 实机 XYFlow 不达标再评估 | 保留候选 |
| dagre / elkjs | 未引入；dagre MIT、elkjs EPL/GPL 双许可 | 仅「一键整理」可选布局，许可证需审核后再定 | 后续评估，本阶段不引入 |
| `@base-ui/react` / `lucide-react` | 已在正式 app 使用 | 复用 menu/tooltip/图标，不新增依赖 | 复用 |

- **结论**：本阶段**不冻结生产引擎、不新增画布依赖**；以 React Flow 为主候选做 Adapter 设计与 Mock 联调，生产选型以负责人实机裁决为准。

---

## 11. 分批开发顺序及每批 Windows 真机验收标准 [本设计]

> 以下为**后续 PHASE-1A 实施**的建议批次（本任务不实施）。每批均以「启动 JY-OS.bat → 真机可运行可操作」为准，不接受静态截图/空壳；自动化测试不替代真机。

| 批次 | 内容 | Windows 真机验收标准 |
|---|---|---|
| B0 | 设计落地准备：新增 `canvas` 页面骨架、组件目录、Mock 框架、命令注册中心声明层 | 启动器进入 AI 画布页不白屏；原工作台/模块导航无回归（UI-01/03/04 冒烟）；Mock 开关可切换 |
| B1 | 画布核心：Adapter + 候选引擎、节点增删改移、选择/框选、滚轮/中键平移、空格+左键抓手、Undo/Redo | 真机鼠标完成自由摆放/框选/删除/撤销；**按住空格+左键拖动可平移画布**，文本输入聚焦时空格不触发抓手；键盘 Tab/Enter/Delete 可达 |
| B2 | 素材与快捷交互：素材导入落节点、快捷工具栏、右键菜单、三入口命令一致 | 真机导入本地图片/视频/文字并落节点；三入口命令可用性一致；未选素材时禁用项正确 |
| B3 | 创作面板 + 模型/渠道选择 + 结果卡片 + Mock 任务流程 | 真机完成「选素材→选模型渠道→提交 Mock 任务→结果卡片→释放到画布/继续创作」闭环；跨渠道切换弹确认；Agent 不自动改渠道 |
| B4 | Agent 弹出面板 + 右下三入口 + 视口/偏好持久化 | 真机顶部 Agent 弹出/收起/点外关闭/Esc；面板显示画布选中上下文（只读）；三入口可操作；重启后画布视口/面板状态保留 |
| B5 | 后端正式接口接入（**需另行授权**）+ 回归 | 真机走真实 IPC 持久化（Task/Asset 落库）；断网/异常不白屏；原全部测试回归；安装包测试（D7/U8 另行） |

- 每批产出：真机操作记录（日志/录屏/截图佐证）+ 自动化用例 + 回归结果，明确 PASS/FAIL/NOT VERIFIED。

---

## 12. 与 V1.1.3 冻结架构和 PHASE-1 后端数据底座的衔接 [本设计]

### 12.1 与冻结架构衔接
- **不修改** V1.1.3 架构、26 条已接受 ADR、main、后端封口代码。
- 画布核心定位保持「自由创作入口、非工作流执行图」；连线仅可选引用（Product/Canvas V1 §0）。
- 三入口共享 `CreationCommandRegistry`，Renderer 只声明与校验、执行在 Main/Worker（Canvas V1 §2，ADR-V1.1-005）。
- 模型/渠道两步选择、ChannelSelection 多条保留不覆盖、禁止静默切换、Agent 服从用户选择（Model-Channel/Agent 文档）。
- 六实体与关联（Task/RequestAttempt/ResultAsset/Asset/ChainNode/ChannelSelection）严格按冻结字段，不新增状态/规则；`partial_succeeded` 未决迁移保持未决。

### 12.2 与 PHASE-1 后端衔接
- 实体形状/ID 格式/状态枚举复用后端契约（§9.2）；Mock 与正式接口同构，切换不改 UI。
- 持久化走后端固定 IPC（repoCall 白名单 + assetWrite/read/delete），不新增通用 SQL/文件通道。
- 资产引用计数与删除闭环由后端 R1/R2 保障；前端只发 assetId，不传计数/路径（R1-2 边界）。
- 备份/恢复为 Worker 内部控制操作，前端不暴露文件路径（R1-4 边界）。

---

## 13. 风险与待负责人决策事项 [待决策]

1. **生产画布引擎冻结**：UI-04-TECH 报告非最终裁决、R1 实机 NOT RUN。请负责人裁决是否以 React Flow 为生产底座（ADR-V1-002 已 Accepted），或安排实机复测后定案。**本设计不擅自冻结。**
2. **右下三入口语义**：一键整理画布、小地图、消耗统计在冻结架构未定义规则，需确认交互语义与数据来源（尤其消耗统计的成本可得性 U11）。
3. **领域服务 IPC 扩展**：PHASE-1 后端仅通用 Repository IPC，无高层命令（submitCreation/switchChannel/agentChat）；正式化需后端另授权新增受控 IPC。
4. **Model/Channel 清单与价格**：[待核实]，Mock 用示例数据，不编造真实价格/渠道。
5. **DX-OS 参考边界**：仅依据任务书文字原则设计，未访问其私有源码，不声称完整复刻（Product V1 §6）。
6. **技术体验入口下线时间**：D5 未决，保留入口不冒充正式画布。
7. **模拟器与可访问性**：键盘/屏幕阅读器专项审计未在 UI-04-TECH 覆盖，正式化需补。
8. **正式安装包**：D7/U8 与 asar 内运行未验证，保持 NOT VERIFIED，不虚报 PASS。

---

## 14. 不再范围（本任务严格禁止）
- 不改应用代码、不改依赖/锁文件、不合并 main、不启动 PHASE-1B。
- 不做后端/R3/数据库/IPC 完善、不接真实模型/API/MCP/Provider。
- 不改冻结架构/ADR、不创造业务规则、不把未验证引擎定为生产方案。

---

**状态：PHASE-1A 设计方案提交，等待 ChatGPT 项目负责人审核。提交后立即停止，不启动任何实施。**
