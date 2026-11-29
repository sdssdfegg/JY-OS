# UI-03 任务书：正式应用模块接入框架

- 项目：JY-OS
- 工作包：UI-03
- 状态：已授权执行
- 目标分支：`feat/ui-03-module-framework`
- 基线分支：`fix/ui-02-r1-renderer-mime`
- 基线提交：以目标分支创建时的基线为准；执行前必须核实其包含 UI-02-R1 修复及 UI-01/UI-02 全部已验收内容。
- 项目负责人 / 总架构师：ChatGPT
- 执行者：受托 Git 仓库执行 AI
- 本任务只授权本任务书列出的工作；不授权合并 `main` 或启动 UI-04。

## 1. 背景与当前事实

目前正式应用位于 `apps/desktop/`，Electron + Forge + Vite + React + TypeScript。UI-01 已建立工作台外壳，UI-02 与 UI-02-R1 已完成 Windows 启动链路和 Renderer 白屏修复，用户已在 Windows 实机确认工作台正常显示。

当前 Renderer 的关键实现：
- `src/renderer/App.tsx` 用 `useState(currentId)` 管理当前页面，并通过 `kind === 'workbench'` 条件选择工作台或占位页。
- `src/renderer/state/navigation.ts` 保存导航分组、导航项、Settings 项和查找函数。
- `src/renderer/types/navigation.ts` 定义 `NavItem` / `NavGroup`。
- `Sidebar`、`WorkbenchPage`、`Toolbar`、`ContextPanel` 共同消费导航元数据。
- 除工作台外，AI 画布、图像生成、视频生成、AI 换装、详情页创作、Agent、Skills、MCP、资产库和设置目前均为明确的规划中占位入口。

当前问题不是导航按钮失效，而是未来每新增一个业务模块，都可能继续向 `App.tsx` 添加条件分支，并让导航元数据、页面渲染和模块状态逐渐分散。UI-03 要解决的是这个扩展性问题，而不是提前实现所有业务模块。

## 2. 目标

建立轻量、类型安全、可测试的 Renderer 模块接入框架，使后续每个业务模块能够按统一规则注册，并由统一页面宿主加载。

完成后应达到：
1. 模块元数据有唯一可信来源，不在 Sidebar、Workbench 和 App 中重复维护。
2. 导航分组、导航项、Settings 项、面包屑和入口卡片继续由统一元数据驱动。
3. 当前页面渲染由统一 Module Host / Page Resolver 负责，不再在顶层 App 中堆叠业务页面条件判断。
4. 新模块可以通过新增模块定义和页面注册接入，不需要反复修改多个不相关的 shell 组件。
5. 未实现模块仍清楚显示「规划中」，不伪造功能。
6. 保留现有 UI-01 外观、导航 ID、分组、布局和用户偏好行为。

## 3. 已批准的架构边界

本工作包批准采用以下最小架构，不需要再提交架构变更申请：

- 在 `apps/desktop/src/renderer/` 内建立清晰的模块元数据 / 页面注册 / 页面宿主边界。
- 模块元数据是导航信息的单一事实来源；`NAV_GROUPS`、`ALL_ITEMS`、`SETTINGS_ITEM`、`findNavItem()`、`findGroupLabel()` 等现有导出可以保留为兼容派生 API，但不得复制维护第二份数据。
- 建立明确的页面注册机制和统一页面宿主。页面宿主接收当前模块及必要的导航回调，负责选择实际页面或规划中占位页。
- 保持轻量：优先使用 React / TypeScript 原生能力，不引入 React Router、状态管理库、依赖注入容器或其他新依赖。
- 当前模块状态只区分已实现与规划中所需的最小状态；不要提前设计复杂插件协议、权限系统、动态远程模块或微前端。
- 不需要引入持久化路由、深链接、工作区数据库或跨窗口状态。

如执行者认为上述边界存在无法解决的技术冲突，必须先停止并提交具体证据，不得自行更换方案。

## 4. 允许修改路径

仅允许：
- `apps/desktop/src/renderer/**`
- `apps/desktop/evidence/**`（只允许新增 UI-03 专用验证脚本及其新证据，不覆盖 UI-01 / APP-00 历史证据）
- `apps/desktop/package.json`（仅当需要增加一个无新依赖的 UI-03 验证脚本命令时）
- `docs/architecture/adr/ADR-0001-renderer-module-registry.md`（本任务已明确批准新增此 ADR）
- `docs/architecture/stage1/handovers/UI-03-Handoff.md`

不在上述清单的路径一律禁止修改。

## 5. 明确禁止事项

本工作包不得：
- 修改 Electron Main、Preload、IPC 契约、Forge 配置、Vite 配置、启动 BAT 或启动器脚本。
- 修改 Electron 安全设置、CSP、CDP 行为、窗口策略或进程清理逻辑。
- 修改 `prototypes/**`、`docs/project-governance/**`、`AGENTS.md`、根 README 或其他阶段交付物。
- 新增 npm/pnpm 依赖，升级或替换现有依赖。
- 接入真实模型 API、API Key、中转站、网络服务、数据库、文件系统、MCP Server 或 Agent。
- 实现 AI 画布、图像/视频生成、AI 换装、详情页创作等业务逻辑。
- 删除「规划中」状态或伪造生成记录、项目、任务数量、模型状态。
- 重做 UI-01 视觉设计、改变设计 Token、导航分组、导航项 ID、布局尺寸或主题风格。
- 修改 `main`，创建其他分支，合并分支，或向未授权仓库推送。

## 6. 实施要求

### 6.1 开始前检查
1. 确认仓库为 `sdssdfegg/JY-OS`。
2. 确认当前分支为 `feat/ui-03-module-framework`，基线来自 `fix/ui-02-r1-renderer-mime`。
3. 检查工作区无未提交改动；如执行环境不是 GitHub 远程工作区，禁止覆盖或清理任何未知改动。
4. 阅读 `AGENTS.md`、本任务书、UI-01/UI-02/UI-02-R1 Handoff 和相关 Renderer 源码。
5. 对当前导航 ID、分组、页面标题、入口卡片数量及测试脚本建立基线清单。

### 6.2 设计与实现
1. 先写简短实现计划，明确模块元数据、页面注册和页面宿主各自职责。
2. 将导航元数据整理为单一注册源，保持现有所有 ID、标签、图标、描述、分组和 Settings 位置不变。
3. 提供类型安全的查找 API；对重复 ID、未知模块、缺失页面注册等情况提供可预测的安全回退，不能白屏或抛出未处理异常。
4. 建立统一页面宿主，将现有工作台页与规划中占位页接入。
5. 顶层 `App.tsx` 只负责组合 Shell、读取当前模块和调用页面宿主，不再承担具体模块页面选择细节。
6. Sidebar、WorkbenchPage、Toolbar、ContextPanel 继续使用同一注册源或其派生结果，不得重复定义模块信息。
7. 不改变 UI 视觉结构、键盘可达性、主题、折叠行为、上下文面板行为和现有导航交互。
8. 页面注册机制必须方便后续模块单独接入；但本次不创建虚假的业务页面。

### 6.3 ADR
新增 `ADR-0001-renderer-module-registry.md`，简要记录：
- 背景与现有问题；
- 选择的模块注册 / 页面解析方案；
- 为什么不引入路由或状态管理第三方库；
- 依赖方向与循环依赖防护；
- 未来新增模块的接入步骤；
- 方案限制和未来可演进点。

ADR 只记录本任务已批准的轻量方案，不得借机扩展成全局插件系统或 Agent 架构决策。

### 6.4 验证
至少执行并如实记录：
- `pnpm typecheck`
- `pnpm lint`
- 新增 UI-03 验证脚本：覆盖所有导航 ID 唯一性、分组与面包屑、工作台入口与侧栏跳转一致、Settings 导航、规划中模块占位、未知 ID 回退。
- 复用或补充现有真实 Electron UI-01 回归：工作台显示、导航跳转、折叠/展开、主题、上下文面板、键盘焦点、无横向溢出。
- 如果真实 Electron GUI 不可用，必须明确标记未验证；不得用静态测试冒充真实 GUI 测试。
- 验证脚本不得覆盖 UI-01 原有截图或 JSONL 证据；新证据使用 UI-03 独立文件名。
- 所有测试失败都必须保留真实失败结果，不能降低断言或删除用例来制造 PASS。

## 7. 验收标准

以下全部满足才可申请 PASS：

1. 所有现有导航项的 ID、标签、图标、描述、分组与 Settings 位置保持不变。
2. Sidebar、工作台入口卡片、Toolbar 面包屑、ContextPanel 与页面宿主使用同一注册源。
3. 新增一个测试用模块定义时，按规定增加注册信息即可进入导航与页面宿主；不需要在多个 shell 组件添加硬编码分支。
4. 顶层 App 不再直接判断具体业务页面类型来选择页面。
5. 工作台正常显示，入口卡片与侧栏导航能到达相同页面。
6. 所有未实现模块继续显示真实「规划中」状态；不出现假功能。
7. 未知 ID、重复注册或缺少页面解析时有安全、可测的回退或明确验证失败，不出现空白页面。
8. UI-01 的浅色/深色主题、导航折叠、上下文面板、面包屑、键盘焦点和响应式布局无回归。
9. TypeScript 与 lint 通过；新增测试有可复现命令和原始结果。
10. 无新依赖、无越权文件、无安全边界变化。
11. Handoff 明确区分远程源码审查、自动化测试、真实 Electron GUI 实测和待验证事项。

## 8. 交付物

- 完整实现代码，提交在 `feat/ui-03-module-framework`。
- `docs/architecture/adr/ADR-0001-renderer-module-registry.md`。
- `docs/architecture/stage1/handovers/UI-03-Handoff.md`。
- UI-03 专用测试脚本及独立证据文件（如运行环境允许）。
- 最终 Handoff 必须包含：分支、基线、HEAD commit、变更文件、实现说明、测试命令与结果、截图/日志路径、已知问题、未验证事项、停止点。

## 9. Git 规则与停止条件

- 仅在 `feat/ui-03-module-framework` 分支开发并提交。
- 不修改、不推送、不合并 `main`。
- 不创建其他分支，不改 remote。
- 每次提交保持主题清晰，避免把无关格式化混入。
- 如发现需要修改允许路径之外的文件、需要新增依赖、需要修改 Main/Preload/IPC 或需要改变已冻结 UI-01 设计，应立即停止并提交阻塞说明。
- 完成后停止，不自行启动 UI-04；等待 ChatGPT 项目负责人独立审查和验收。

## 10. 执行 AI 最终回复格式

完成后只需报告：
1. 分支与 HEAD commit；
2. 变更文件清单；
3. 验收项逐条结果；
4. 实际执行的测试命令和原始结果；
5. 真实 Electron GUI 是否运行；
6. 已知问题和未验证项；
7. 是否严格遵守任务范围；
8. 停止等待负责人验收。

不得宣称 ChatGPT 已验收；验收权属于项目负责人。
