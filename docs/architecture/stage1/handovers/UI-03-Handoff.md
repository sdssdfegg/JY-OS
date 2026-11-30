# UI-03 Handoff — Renderer 模块注册与页面宿主

- 工作包：UI-03
- 状态：远程源码实施已提交；等待项目负责人独立审查
- 目标分支：`feat/ui-03-module-framework`
- 指定父基线：`d8d8bda51c91b056b74cc79c26c381db8796987c`
- 实施提交：`03112de3972e0903f54cb8906be2494ecb355675`
- 本 Handoff 提交：见当前目标分支 HEAD
- 日期：2026-11-30

## 1. 实施摘要

已在 Renderer 中建立静态模块元数据注册机制、页面注册表、纯页面 Resolver 与统一 ModuleHost。所有模块元数据仅定义于 `state/moduleRegistry.ts`；原 `state/navigation.ts` 变为兼容导出门面。

导航组、Settings 项、面包屑和工作台入口组均从模块注册表派生。Sidebar、Toolbar、ContextPanel 沿用既有 API/数据对象；WorkbenchPage 改为读取注册表派生的入口组。App 仅管理当前模块 ID、Shell、偏好和 ModuleHost，不再根据模块 kind 直接选择具体页面。

未实现的模块仍使用 placeholder 页面并显示“规划中”。未知模块 ID、页面键缺少组件注册时，ModuleHost 显示可见安全回退，不渲染空白内容。重复模块 ID 由 registry builder 采用首个定义，并记录 issue；正式注册表的 issue 清单由专用验证脚本断言为空。

## 2. 架构与新增接入方式

- `state/moduleRegistry.ts`：唯一模块和分组定义源；导出模块列表、导航组、Settings、面包屑、工作台入口组及兼容查找 API。
- `state/navigation.ts`：保留旧 API 的兼容 facade，不保存第二份数据。
- `types/navigation.ts`：统一 Module/Page/Navigation 类型契约。
- `pages/registry.ts`：静态页面键到 React 页面组件的显式映射。
- `state/pageResolver.ts`：纯函数解析已知模块、页面注册缺失和未知模块。
- `components/shell/ModuleHost.tsx`：唯一页面承载入口，负责实际页面和安全回退。
- `App.tsx`：组合 shell 和 ModuleHost。

未来新增模块：在模块注册表中增加模块定义；如需新分组则在同一注册文件增加分组定义；若有新页面类型，在页面注册表增加显式组件映射。尚未实现的模块继续指向 `placeholder`，不创建虚假业务页面。

## 3. UI-01 兼容基线

源码对照保留原有 11 个 ID 及顺序：
`workbench`、`canvas`、`image`、`video`、`outfit`、`detail`、`agent`、`skills`、`mcp`、`assets`、`settings`。

四组导航仍为“工作区 / 创作工具 / 智能与扩展 / 资源”；Settings 仍为侧栏页脚独立入口，面包屑分组仍为“系统”。工作台入口继续为 8 项（创作工具 5 项、智能能力 3 项），不包含工作台自身、资源或 Settings。工作台布局 JSX、Tailwind class、Token、Toolbar、Sidebar、ContextPanel、preferences 与主题逻辑未重做。

以上属于远程源码差异审查结论，不等于真实 Electron GUI 回归。

## 4. 测试与证据状态

| 项目 | 状态 | 说明 |
|---|---|---|
| 远程分支/基线/文件差异检查 | PASS | GitHub 远程读取和 compare 取得真实响应 |
| 修改范围与源码交叉审查 | PASS（静态审查） | 仅核对允许文件路径与代码内容；非编译测试 |
| `pnpm typecheck` | NOT RUN | 当前容器无 pnpm、本地工作副本和依赖安装；不得宣称通过 |
| `pnpm lint` | NOT RUN | 同上 |
| `pnpm verify:ui03` | NOT RUN | 脚本已新增，但当前无本地项目与依赖，未运行 |
| UI-01 Electron GUI 回归 | NOT RUN | 当前无 Electron 可执行程序和项目依赖 |
| Windows Electron 实机回归 | NOT VERIFIED | 本次未访问用户 Windows 设备 |
| 真实页面交互/键盘焦点/响应式布局 | NOT VERIFIED | 不能由远程源码审查代替 |

### UI-03 专用验证脚本

新增 `apps/desktop/evidence/ui03-registry-verify.mjs`，使用 Node 内置 assert，不引入测试依赖；验证 ID 与顺序、分组、所有面包屑、工作台入口与侧栏一致性、Settings 位置、规划中状态、页面解析、缺失页面回退、未知 ID、重复 ID、未知分组及正式 registry issue 清单。

在已安装依赖的 `apps/desktop` 目录运行：

```bash
pnpm verify:ui03
```

脚本预期写入独立证据文件 `apps/desktop/evidence/ui03-registry-verify.jsonl`。**本次未运行该脚本，因此 JSONL 运行证据尚不存在；脚本存在不代表测试 PASS。** 脚本不会覆盖 UI-01 或 APP-00 历史 JSONL/截图。

## 5. 远程开发方式和限制

本次使用 GitHub Connector 的远程文件读取、Git Blob/Tree/Commit 和目标分支 Ref 更新能力实施。未使用本地 Git 工作副本、未 Clone、未运行构建命令。GitHub 远程提交成功只证明 Git 对象和分支更新成功，不证明代码可编译或运行。

## 6. 已知问题和待验证事项

1. 必须在具备 Node/pnpm 依赖的项目环境执行 `pnpm typecheck`、`pnpm lint`、`pnpm verify:ui03`。
2. 必须执行真实 Electron UI-01 回归，检查工作台、侧栏跳转、入口跳转、折叠、主题、ContextPanel、面包屑、键盘焦点和横向溢出。
3. 必须验证运行时未知模块与缺失页面组件的可见回退行为。
4. 本次不生成 Electron GUI 截图，也未改动历史截图或 UI-01/APP-00 证据。
5. 本次远程代码实施不构成 UI-03 最终验收；仍等待项目负责人独立审查。

## 7. 范围与停止

本次变更仅涉及任务书授权的 Renderer 源码、UI-03 专用 evidence 脚本、允许添加验证命令的 desktop package.json、ADR-0001 和本 Handoff。未修改 Main、Preload、IPC、Forge/Vite/CSP、安全配置、启动器、原型、AGENTS、README、锁文件或依赖版本；未新增依赖；未创建其他分支；未合并或修改 main。

本工作包交付后停止。未启动 UI-04，未合并 main，等待 ChatGPT 项目负责人独立审查与验收。
