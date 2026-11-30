# ADR-0001：Renderer 模块注册与页面解析

- 状态：UI-03 提议实现，等待项目负责人验收
- 日期：2026-11-30
- 范围：仅限 `apps/desktop/src/renderer/**`

## 背景

UI-01 的导航数据虽然集中在 `state/navigation.ts`，但工作台入口组又通过 `NAV_GROUPS` 数组下标和单独的标题/提示配置建立映射；`App.tsx` 则直接按页面 kind 选择工作台或占位页。模块元数据、入口呈现和页面选择因此存在多个维护点。

## 决策

采用静态、显式、类型安全的 Renderer 模块注册机制：

1. `state/moduleRegistry.ts` 是唯一模块元数据来源。模块定义包含稳定 ID、展示信息、导航放置位置、页面键和最小状态。
2. 分组定义仅保存分组标签及工作台分组标题/提示；每个模块只声明所属分组。导航组、Settings 项、面包屑和工作台入口组均从同一注册信息派生。
3. `state/navigation.ts` 仅作为兼容门面继续导出 `NAV_GROUPS`、`ALL_ITEMS`、`SETTINGS_ITEM`、`findNavItem()` 和 `findGroupLabel()` 等旧 API，不保存第二份模块数据。
4. `pages/registry.ts` 显式映射页面键到 React 页面组件。
5. `state/pageResolver.ts` 只负责纯解析：识别未知模块、找到已注册页面或报告缺失页面注册。
6. `components/shell/ModuleHost.tsx` 负责渲染已注册页面，并对未知模块或缺失页面提供可见、安全回退。
7. `App.tsx` 只管理当前模块 ID、Shell、偏好与页面宿主，不再选择具体页面类型。

重复模块 ID 采用“首个定义保留”的确定性处理，并记录注册问题；专用验证必须将问题清单为空作为成功条件。未知分组记录为注册问题，不会静默加入错误分组。

## 为什么不引入路由或状态管理依赖

UI-03 只需要桌面窗口内的当前页面选择，不需要 URL、深链接、浏览器历史、跨窗口状态或复杂状态流。React 现有本地状态即可满足；第三方路由和状态管理库会扩大依赖、配置和维护范围，却不能解决模块元数据重复维护的根因。

## 依赖方向与循环依赖控制

- 类型层只定义导航/页面契约，不导入具体页面。
- 模块注册表依赖图标与类型，不依赖 Shell、页面组件或 App。
- 页面 Resolver 依赖类型，不依赖页面实现。
- 页面注册表依赖具体页面与 Resolver 暴露的页面注册类型。
- Module Host 依赖页面注册表、模块元数据门面和纯 Resolver。
- App 依赖 Shell 与 Module Host。

模块注册表不向上导入页面或 App，页面组件不反向依赖 Module Host，因此保持单向依赖，不形成循环引用。

## 新模块接入步骤

1. 在 `moduleRegistry.ts` 的模块定义中新增稳定 ID、标签、图标、描述、所属分组、页面键与状态。
2. 若要加入新分组，在同一文件增加分组定义；不修改 Sidebar 或 Workbench 的模块分支。
3. 在 `pages/registry.ts` 为页面键注册实际组件。
4. 页面组件实现统一 `ModulePageProps` 契约；尚未实现的模块继续使用 `placeholder` 页面键和 `planned` 状态。
5. 运行 `pnpm typecheck`、`pnpm lint` 与 `pnpm verify:ui03`，并进行 Electron GUI 回归。

## 限制与演进

- 注册表是构建期静态代码，不支持动态远程加载、运行时插件发现或权限系统。
- 本次仅含 `workbench` 与 `placeholder` 两种页面键；未来新增页面类型必须通过显式类型和静态页面注册扩展。
- 当前页面选择仍保存在 App 的 React 状态中，不提供深链接或持久化路由。
- 未来可以在不引入插件系统的前提下，按独立工作包扩展模块页面和模块自有状态。
