# UI-04-ARCH：AI 无限画布正式产品架构摸底报告

- 工作包：UI-04-ARCH
- 文档性质：只读技术研究、现状盘点、架构方案建议；不是产品实现，也不是正式架构冻结
- 日期：2026-11-30
- 仓库：sdssdfegg/JY-OS
- 研究基线：feat/ui-03-module-framework @ 069c4b8ac62ad04e00930d850223aa0061476a31
- 目标分支：docs/ui-04-canvas-architecture-discovery
- 证据口径：仓库源码 / 冻结基线文档 / 官方资料 / 推断 / 待验证
- 决策权限：本报告只提出建议；渲染引擎、领域模型最终形态、数据层实现、后续工作包放行均由项目负责人裁决

---

## 0. 执行摘要

### 0.1 核心结论

1. **正式应用目前只有 Canvas 模块入口，没有 Canvas 产品能力。** UI-03 的模块注册表中，canvas 仍使用 placeholder 页面键并带 planned 状态；页面注册表只有 workbench 和 placeholder 两个页面。当前没有正式 Canvas 文档模型、节点/边实现、视口引擎、选择状态、撤销重做、自动保存、素材引用或 Canvas 任务接入。
2. **当前 Electron 安全边界是最小壳，不是 Canvas IPC 底座。** Main 只注册 Ping 通道；Preload 只暴露 ping()；没有正式数据库访问层、Utility Process 任务入口或 Canvas/Asset/Task/Provider 通信契约。未来新增能力必须继续遵守窄接口、Sender 校验、Schema 校验和最小权限，不能把原始 ipcRenderer 或 Node 能力交给 Renderer。
3. **建议先验证 @xyflow/react，再决定是否引入 PixiJS。** 对首版节点式创作产品，节点、连接、拖拽、缩放、选择和 React 自定义节点是核心交互，React Flow 能减少从零搭建交互底座的工作量。它不是性能保证：官方文档明确提示节点拖动会频繁触发状态更新，大图需要 memoization、稳定引用和避免全量订阅。应以同一份真实负载对比后决定。
4. **PixiJS 更适合大量视觉对象的 GPU 场景，但不是现成的节点工作流产品。** 它提供场景图、WebGL/WebGPU 渲染和事件系统；节点/边语义、连接端口、编辑器状态、撤销重做、检查器与可访问性映射仍需 JY-OS 自己承担。PixiJS 官方当前建议生产优先使用稳定的 WebGL/WebGL2，WebGPU 仍标为 Experimental。
5. **混合渲染是性能证据驱动的第二选择，不应作为首版默认复杂度。** DOM/React 负责富交互节点、表单和检查器，PixiJS 负责密集图像、边或背景；但坐标同步、命中测试、事件竞争、选择/焦点同步、无障碍和截图测试复杂度显著提高。
6. **领域模型必须由 JY-OS 自己拥有。** CanvasDocument、Node、Edge、Viewport、Selection、Command、Undo/Redo、SchemaVersion 不应直接持久化某个画布库的内部对象。渲染引擎只是读写领域模型的适配器。
7. **保存与任务要分离。** SQLite 负责结构化数据和状态；原始图片/视频放本地文件资产目录；Renderer 不直接读写数据库或访问模型服务。Asset Manager 管文件和引用，Task Engine 管排队/取消/恢复/进度，Provider Center 管模型能力和供应商适配。
8. **性能档位采用任务书要求的 100 / 500 / 1000 节点，3000 作为可选探索档。** 本报告没有运行任何 Canvas 基准、没有得到 Canvas FPS/内存/输入延迟结果；目标阈值应在固定参考机和测试数据后由负责人确定。
9. **建议后续使用独立 Stage 1 工作包编号 UI-04-TECH，不直接把旧 Stage 0 WP-02 当作已完成或自动重启。** 历史 WP-02 的验证目标仍可复用，但 Stage 0→Stage 1 已完成，应由负责人明确决定新编号与历史编号的衔接。

### 0.2 推荐路线（待裁决）

推荐形成以下实施顺序：

- UI-04-TECH：独立技术验证，统一场景下对比 React Flow / PixiJS / 混合方案；
- UI-04-DOMAIN：冻结 Canvas 领域模型、节点契约、命令和版本迁移；
- UI-04-STORAGE：本地文档、资产引用、自动保存、恢复和备份；
- UI-04-MVP：Canvas 页面及最小编辑交互，接入 UI-03 ModuleHost；
- UI-04-TASK：Mock Task / Provider 接入、取消、失败和任务恢复；
- UI-04-PERF：性能、长时间运行、恢复和稳定性强化。

以上仅是建议，不代表这些工作包已获批准或开始。

---

## 一、研究范围、方法与证据等级

### 1.1 仓库和分支基线

远程核验结果：

| 项目 | 核验值 |
|---|---|
| 仓库 | sdssdfegg/JY-OS |
| 研究基线分支 | feat/ui-03-module-framework |
| 研究基线 Commit | 069c4b8ac62ad04e00930d850223aa0061476a31 |
| 目标分支 | docs/ui-04-canvas-architecture-discovery |
| 目标分支初始 HEAD | f2e3301cdea9a927730bab7ff11149e9dc4db5cc |
| 初始 Compare | ahead 1 / behind 0 |
| 初始差异 | 只有本次 UI-04-ARCH 任务书新增文件 |
| Merge Base | 069c4b8ac62ad04e00930d850223aa0061476a31 |

基线分支与目标分支在本次研究开始时一致，目标分支从指定基线派生。以上属于 GitHub 远程元数据实际读取证据，不代表本机 clone 或工作区状态。

### 1.2 研究范围

按任务书读取了：

- AGENTS.md；
- docs/project-governance 中产品布局/工程规范基线和新一代技术架构总设计书；
- docs/architecture/stage0 中技术调研、兼容矩阵、依赖许可证、WP-01 报告、参考机资料、历史验证交付物；
- docs/architecture/stage1 中 Stage 转换记录、UI-01 至 UI-03 任务与 Handoff；
- apps/desktop 当前 Renderer、Main、Preload、共享 IPC 契约、package.json 与锁文件；
- prototypes/ 只读检查其既有验证报告与证据，没有修改或创建新原型。

没有把 JY-Canvas 或 DX-OS 源码作为研究对象，没有读取或复制其他项目源码。

### 1.3 证据标记

| 标记 | 含义 |
|---|---|
| [仓库源码] | 从指定 Git Commit 的真实文件读取 |
| [冻结基线] | 来自 docs/project-governance 或已批准架构/阶段文档；注意建议基线不自动等于最终裁决 |
| [官方资料] | 来自框架/平台/数据库官方文档或官方包元数据 |
| [推断] | 基于源码与资料的架构推理，不表示实现或实测 |
| [待验证] | 需要后续授权的原型、构建、性能或 Windows/Electron 运行验证 |

本报告不把候选包版本当成已安装依赖，不把旧原型的 Utility Process 测试当作 Canvas 测试，也不把官方性能建议写成 JY-OS 实测数字。

### 1.4 官方资料检查日期与版本快照

截至 2026-11-30 的官方包信息：

| 候选 | 版本快照 | 许可证 | 仓库实际锁定情况 |
|---|---:|---|---|
| @xyflow/react | 13.0.3 | MIT | package.json / pnpm-lock.yaml 均未发现 |
| pixi.js | 8.23.0 | MIT | package.json / pnpm-lock.yaml 均未发现 |

上述是公开包信息，不代表已安装、已构建或已与 Electron 45 / Vite 8 实测兼容。引入前须再次核验版本、许可证、依赖树、React 版本兼容和 Electron 构建产物。

---

## 二、当前正式应用现状盘点

### 2.1 已有 / 部分具备 / 尚未实现矩阵

| 能力 | 当前状态 | 事实与证据 | 说明 |
|---|---|---|---|
| Canvas 页面入口 | 部分具备 | [仓库源码] moduleRegistry.ts 中存在 canvas 模块，pageKey=placeholder、status=planned | 有导航入口，不是 Canvas 页面 |
| UI-03 ModuleHost 接入点 | 已有 | [仓库源码] pages/registry.ts、components/shell/ModuleHost.tsx | 未来可在统一页面注册机制中注册 CanvasPage |
| Canvas 领域模型 | 尚未实现 | [仓库源码] apps/desktop/src/renderer 无 CanvasDocument/CanvasNode/CanvasEdge 等 | 概念只见于治理架构文档 |
| 节点注册与序列化 | 尚未实现 | [仓库源码] 无节点类型注册表或 Serializer | 不应将 UI 组件直接作为数据类型 |
| 连线与端口 | 尚未实现 | [仓库源码] 无 Edge/Port 领域实现 | 未来需定义语义与兼容规则 |
| 视口/无限平移/缩放 | 尚未实现 | [仓库源码] 无 Canvas viewport store/renderer | 不能仅因页面描述写“无限画布”就认定已实现 |
| 选择/多选/框选 | 尚未实现 | [仓库源码] 无 Canvas selection state | 只有现有 Shell 焦点行为 |
| 撤销/重做 | 尚未实现 | [仓库源码] 无 Canvas Command/History | preferences 不是业务历史 |
| Canvas 持久化/自动保存 | 尚未实现 | [仓库源码] 无 Canvas Storage/Repository | preferences.ts 仅保存主题、侧栏折叠和 ContextPanel 状态 |
| 崩溃恢复/版本迁移 | 尚未实现 | [仓库源码] 无 Canvas 文档 schema 或 migration | 治理文档提出目标，产品代码未落地 |
| Asset 引用与缩略图 | 尚未实现 | [仓库源码] 无正式 Asset Manager API、数据库或缩略图任务 | UI-01 的 ContextPanel 不是资产管理器 |
| Task 状态和异步事件 | 尚未实现 | [仓库源码] 当前 Main 只注册 Ping IPC | 历史 Spike 中的 mock task 不属于正式应用 |
| Provider/API 边界 | 尚未实现 | [仓库源码] 无 Provider Adapter / Model Registry | 禁止 Renderer 直接发起模型请求 |
| Main/Preload 安全边界 | 已有最小壳 | [仓库源码] Main 有 Sender/Frame 验证、CSP、导航/新窗口拒绝；Preload 只暴露 ping() | 不能据此认为未来 Canvas API 已有 |
| Utility Process | 部分具备（仅历史验证） | [冻结基线] prototypes/desktop-shell-spike 的 WP-01/R2 记录过模拟任务完成、取消和退出 | 不是 apps/desktop 正式产品代码，不能直接复制当作实现 |
| 性能监控/Canvas 基准 | 尚未实现 | [仓库源码] 无 Canvas 性能采样/数据集/脚本 | 没有 Canvas FPS、内存、交互延迟数据 |
| 键盘/可访问性 | 部分具备（Shell 层） | [冻结基线] UI-01 已验证 Shell 焦点和导航；React Flow/Pixi 官方有自己的 A11y 机制 | Canvas 级节点焦点、连线键盘操作仍需设计和测试 |
| 模块扩展注册 | 已有（通用机制） | [仓库源码] UI-03 moduleRegistry/page registry/Resolver/ModuleHost | 可承载未来 Canvas 页面，不包含 Canvas 内部架构 |

### 2.2 当前正式依赖核对

apps/desktop/package.json 当前含 React、Electron、Forge、Vite、TypeScript、Oxlint、Base UI、lucide-react 等。

实际 package.json 与 apps/desktop/pnpm-lock.yaml 中均未发现：

- @xyflow/react；
- pixi.js；
- Zustand；
- better-sqlite3。

因此这些包在当前正式项目中只能标记为“候选/未接入”，不可称为现有 Canvas 引擎、状态管理器或数据库驱动。

### 2.3 UI-03 如何承载 Canvas 页面

当前已存在的接入点：

- moduleRegistry.ts：canvas 模块元数据目前指向 placeholder；
- pages/registry.ts：页面键到页面组件的静态映射；
- ModuleHost.tsx：按模块元数据解析并渲染对应页面；
- PlaceholderPage.tsx：当前展示“规划中”。

未来由单独授权的 Canvas UI 工作包把 canvas 模块的页面键注册为真实 Canvas 页面即可，不需要在 App.tsx 再追加针对 canvas 的类型判断。Canvas 页面自己的子模块（工具栏、节点视图、检查器、任务抽屉等）属于 Canvas 内部边界，不应回写 Shell 的导航逻辑。

[推断] UI-03 提供的是“业务页面接入点”，不是 Canvas 的状态、渲染、存储和任务框架。

---

## 三、Canvas MVP 范围建议

### 3.1 产品定位

建议第一版定义为：

**单用户、本地优先、以节点组织多模态创作过程的无限画布。**

它先解决创作者在一个工作区内摆放素材、编写提示词、连接输入与输出、查看任务产物和整理结果的问题。首版不是完整流程自动化平台，也不是任意脚本执行器或 Agent 自治运行环境。

与单纯“把节点摆在无限大的白板上”不同，JY-OS 画布应保留明确的数据关系：

- 节点表示内容、输入、任务或产物；
- 连线表示明确的输入引用或依赖关系；
- Asset ID 表示文件资源归属；
- Task ID 表示异步工作权威状态；
- Provider 仅由任务服务访问，Canvas 仅展示能力和任务状态。

### 3.2 第一版必须包含

| 能力 | MVP 要求 |
|---|---|
| 文档 | 新建、命名、打开、关闭、保存、最近文档 |
| 视口 | 无限平移、缩放、适配内容、回到原点/适配视图 |
| 基础操作 | 选择、拖动、删除、复制/粘贴、框选、多选、对齐/分布可按优先级分阶段 |
| 节点 | 添加、移动、调整尺寸、最小属性编辑、删除 |
| 连线 | 端口连接、断开、连接校验、连接选择/删除 |
| 组织 | 分组/折叠分组、层级顺序、节点对齐 |
| 内容 | 文本、图片、参考图、生成任务配置、输出结果 |
| 历史 | 可预测的 Undo/Redo，拖动一组节点视为一次语义操作 |
| 保存 | 自动保存状态提示、关闭前保存屏障、重新打开一致 |
| 素材 | 导入图片/视频/文件（首版可以先实现图片），缩略图、引用保护 |
| 任务 | 初期使用 Mock Task 验证排队、运行、成功、失败、取消和重试状态；不接真实付费服务 |
| 错误 | 文档加载失败、素材缺失、保存失败、任务失败均有明确反馈 |
| 可访问性 | 画布工具、节点选择、检查器和关键操作可通过键盘操作，焦点可见 |

### 3.3 节点类型分层建议

治理总设计书第 6.3 列出了 TextNode、ImageNode、ReferenceNode、ModelTaskNode、VideoNode、GroupNode、AgentTaskNode、OutputNode；第 17 部分 Stage 3 MVP 又列出了文本、图片、参考图、生成任务、输出节点，并把模型中心/任务引擎与 Agent 分开安排。

为了不把后续系统能力提前压入首版，建议分成三组：

**首版核心节点：**

1. TextNode：文本、提示词、备注、说明；
2. ImageNode：导入图片、已有图片资产、生成结果；
3. ReferenceNode：一个或多个参考素材引用；
4. ModelTaskNode：任务类型、模型选择引用、参数快照、输入/输出引用和任务状态投影；首阶段只走 Mock Task；
5. OutputNode：交付/结果引用、预览、导出入口；
6. GroupNode：空间组织，不代表可执行流程。

**后续接入节点：**

- VideoNode：待视频生成、视频资源和大文件预览链路确定后再投入；
- AgentTaskNode：待 Agent Runtime、工具权限和任务状态边界确定后再投入。

这里不是删除治理总设计书列出的节点类型，而是建议区分“数据模型可预留”和“首版实际实现/激活”。请负责人裁决这两类节点是否必须进入第一轮 UI MVP。

### 3.4 连线是否是 MVP 必需能力

建议**必须包含连线，但首版只赋予有限、明确的语义**：

- ReferenceNode → ModelTaskNode：表示参考输入；
- TextNode → ModelTaskNode：表示提示词/文本输入；
- ImageNode → ModelTaskNode：表示图像输入；
- ModelTaskNode → OutputNode：表示输出关系。

第一版连线不自动等价于“点击运行就递归执行所有上游节点”。连线要校验端口类型、输入数量、是否自连接、重复连接以及禁止的循环依赖。真正的执行图、条件节点、分支、循环、动态依赖和工作流编排延期到 Task/Workflow 工作包。

这样可以让用户组织生产上下文，又避免在画布 MVP 阶段实现完整工作流引擎。

### 3.5 首版明确不做

- 多人实时协作、评论协作、云同步；
- 云端项目文件存储和在线多设备编辑；
- 插件市场、动态远程节点、任意第三方 JS；
- 任意脚本执行、开放 Shell、自动操作用户文件系统；
- 多 Agent 自主协商、复杂 Agent 循环；
- 视频时间线和专业视频编辑器；
- 完整 ComfyUI 式工作流执行器；
- 无限制的循环/条件/并发分支图；
- 真实模型 API/中转站接入，直到 Provider/Task 工作包单独获批；
- 自动清理用户文件或未确认的素材物理删除。

### 3.6 空画布到可重新打开的最小用户流程

1. 用户新建 Canvas Document，系统生成文档 ID 和 schemaVersion；
2. 用户拖入图片/素材或创建文本节点；
3. 节点位置和尺寸以世界坐标保存在领域模型；
4. 用户通过连接端口把文本/图片/参考图关联到 ModelTask；
5. 用户修改节点属性，界面标记为“保存中”；
6. Storage 保存事务提交后，UI 显示“已保存”；失败时保留未保存提示、提供重试；
7. 退出前等待保存屏障完成；
8. 再次打开同一工作区，文档、节点、连线、资源引用和视口恢复；
9. 如果素材缺失或文档版本较新/不可迁移，不静默丢弃数据，而显示可恢复/只读/导入失败原因。

---

## 四、渲染引擎比较与推荐

### 4.1 三条路线并非完全同类

- @xyflow/react 是 React 节点/连线编辑器库，提供图节点语义、端口、连接和交互。
- PixiJS 是 2D 渲染引擎和场景图系统，适合大量 2D 视觉对象，但不是开箱即用的节点式工作流编辑器。
- 混合方案是应用级组合架构，需要自行规定 DOM 与 GPU 图层的分工，不能把它当成一款单独引擎。

### 4.2 对比矩阵

| 维度 | @xyflow/react | PixiJS | DOM + PixiJS 混合 |
|---|---|---|---|
| 平移/缩放 | 自带 React Flow 视口交互 | 需要自行维护 Canvas Camera/Transform | 两套坐标需统一 |
| 节点/边语义 | 内置 Node/Edge、Handle、Connection | 需自行定义领域对象/端口/连接 | 数据模型自定义，渲染分层 |
| 选择/框选 | 提供编辑器级交互能力 | 需实现命中、框选、选择同步 | DOM 与 Pixi 选择状态同步 |
| 命中测试 | DOM/SVG/React Flow 管理 | Scene Graph EventSystem 与 hitArea | 不同层之间要判定事件优先级 |
| React 复杂节点 | 天然适配自定义 React Node | 富表单一般需 DOM overlay | DOM 节点比较自然 |
| 图片/视频密集画面 | 大量 DOM 节点和 React更新可能变贵，需测量与裁剪 | WebGL Sprite/Texture/Batch 较适合高密视觉对象 | Pixi 管密集视觉，DOM 管交互 |
| 虚拟化/视口裁剪 | 可结合隐藏/渲染策略，具体需基准 | culling/scene management 可自控；默认不代表自动最优 | 可按图层独立裁剪 |
| 连线与端口 | 现成编辑器概念 | 自行构建图形/几何/端口/边关系 | 连接语义仍由领域服务实现 |
| 键盘/可访问性 | 官方提供 Tab、Enter/Space、Esc、方向键移动、ARIA 帮助 | 需启用 Accessibility DOM Overlay 并映射对象 | DOM 控件较好，Pixi对象仍需映射 |
| GPU/纹理管理 | 主要依赖浏览器 DOM/SVG/图片呈现 | 对纹理、Batch、销毁时机有直接控制 | 可做专业图像层，但生命周期复杂 |
| 自定义视觉 | React 节点自由度高 | 2D 绘制能力强 | 两种自由度都保留 |
| 性能调优 | 需限制不必要 React 重渲染和昂贵节点 | 需场景图、批处理、culling、纹理预算、命中优化 | 需要同时优化两个渲染系统 |
| 实现成本 | 首版相对最低 | 首版图编辑能力建设成本最高 | 最高 |
| AI Agent 可维护性 | React/TS 常见模式较多 | 要理解 Pixi 场景图、渲染循环和资源生命周期 | 同时维护两套模型，最难 |
| 许可证 | MIT；商业分发注意 attribution 支持政策 | MIT | 分别遵循所用库许可证 |
| 当前项目状态 | 未安装/未锁定 | 未安装/未锁定 | 未实现 |

### 4.3 @xyflow/react 的优点与限制

**优点：**

- 直接提供节点、连线、Handle、连接动作、缩放、平移、拖动和选择等节点编辑器基础功能；
- React 自定义节点可以自然承载文本区、图片预览、任务标签和轻量参数表单；
- 官方提供节点/边键盘聚焦与屏幕阅读器支持；
- 可以较快验证用户真正需要的节点结构和交互，而不用先实现一个完整图编辑器；
- MIT 许可证，适合商业使用；若移除官方 attribution 展示，需注意 xyflow 官方支持/订阅政策，这不是 MIT 许可强制义务。

**限制：**

- 节点拖动会引起频繁状态更新；官方性能指南建议自定义 Node/Edge、函数、数组和对象保持稳定引用，避免组件订阅整个 nodes/edges 集合；
- 大量复杂 React Node、实时图片预览、多个检查器和状态联动会增加 DOM/React 更新成本；
- 图规模、节点复杂度、边密度和缩略图数量都影响结果，不能用“库本身支持大图”替代实测；
- 13.0.3 是当前候选快照，不代表它与项目所有配置已经构建/打包兼容。

**评估：** 第一条验证路线首选。它的主要价值是缩短首版节点编辑器开发路径，而非保证 1000 节点一定达标。

### 4.4 PixiJS 的优点与限制

**优点：**

- 场景图和 2D 渲染器可让大量图片、纹理和视觉对象走统一渲染通道；
- WebGL/WebGL2 目前为官方稳定推荐路线；
- 可以精细控制显示对象、Texture、Hit Area、EventMode、Batch 和资源释放；
- 对图片墙、缩略图密集展示、背景/边/装饰层等视觉对象有较大的控制空间。

**限制：**

- PixiJS 不直接提供 JY-OS 需要的节点文档、连接端口、节点业务类型、命令系统、Undo/Redo、任务状态和 Inspector；
- 场景图事件系统会遍历交互对象做命中测试；需要设置 eventMode、interactiveChildren 和 hitArea，不能把“GPU 渲染”理解成所有交互也自动更快；
- 需要自己实现键盘焦点、语义标签、屏幕阅读器和 DOM 控件映射。官方 Accessibility 模块提供 DOM Overlay，但必须显式启用、管理和测试；
- 纹理显存、异步加载、缩放分辨率、卸载时机需要明确管理；
- WebGPU 在当前官方文档仍标为实验性，生产验证应先采用 WebGL 路线，而不是依赖 WebGPU 性能预期。

**评估：** 适合作为高密度视觉层候选，或当 React Flow 路线通过真实数据证明无法达到目标后再考虑作为完整引擎。

### 4.5 混合渲染架构

可考虑的分工：

- DOM/React：编辑中的富节点、文本输入、属性面板、菜单、工具栏、无障碍控件；
- PixiJS：大量只读图像/缩略图、背景、边或可视化密集对象；
- Canvas Domain：持有唯一节点/边/视口数据；
- Canvas Adapter：统一 world/screen 坐标、选择、事件与层级映射；
- Asset Manager：仅在视口需要时提供缩略图 URI/纹理资源，离开视口后释放或降级。

主要风险：

1. DOM 与 Pixi 的坐标变换和缩放锚点必须完全一致；
2. 鼠标按下、拖拽、框选、滚轮、文字选择、输入控件焦点可能相互抢事件；
3. 选择态、层级、键盘 Tab 顺序、ARIA 节点描述需要跨图层同步；
4. GPU 资源和 DOM 节点的生命周期可能不同步；
5. 测试必须同时覆盖浏览器截图、Canvas 命中和 DOM 焦点。

**评估：** 它可能是更灵活的后期路线，但只有在基准测试显示单一路线有明确瓶颈，且混合原型验证了性能收益高于复杂度时才值得引入。

### 4.6 推荐意见

**推荐方案：先以 @xyflow/react 作为 UI-04-TECH 的首要候选，保持 CanvasEngineAdapter 和独立领域模型；同一测试数据集同时实现 PixiJS 对照；混合方案作为按需第三路线。**

**备选：** 如果 PixiJS 在真实媒体密集数据下表现明显更好，且节点交互/可访问性实现成本可控，可选择 PixiJS 为主渲染层；若只是缩略图层成为瓶颈，优先验证混合渲染。

**不推荐：** 在没有真实节点/边/缩略图负载前直接决定 PixiJS 或混合；也不推荐把 React Flow 内部 Node/Edge 对象直接当持久化数据格式。

**证据强度：** 官方文档支持功能范围、性能调优方式和许可证；对 JY-OS 产品目标的路线选择属于架构推断。实际性能比较完全待验证。

---

## 五、引擎无关领域模型设计

### 5.1 分层原则

Canvas 至少分成四层：

1. **Domain：** CanvasDocument、Node、Edge、Port、Viewport、Command、Revision、SchemaVersion、Validation；
2. **Application：** 创建/删除/移动/连接/撤销/重做/保存等用例；
3. **Engine Adapter：** 将领域对象映射成 React Flow 或 PixiJS 的渲染对象，把用户手势转换成领域命令；
4. **Presentation：** CanvasPage、工具栏、画布视口、节点视图、Inspector、任务抽屉。

领域层不导入 React、DOM、React Flow、PixiJS 或 Electron API。渲染层也不能成为数据的唯一持有者。

### 5.2 概念模型

以下为接口方向草图，不是可以直接提交到产品代码的最终类型：

    CanvasDocument
      id
      workspaceId / projectId
      schemaVersion
      title
      revision
      nodes[]
      edges[]
      viewport
      createdAt / updatedAt

    CanvasNode
      id
      typeId
      typeVersion
      position { x, y }
      size { width, height }
      zIndex
      data
      assetRefs[]
      taskRef?
      createdAt / updatedAt

    CanvasEdge
      id
      sourceNodeId / sourcePortId
      targetNodeId / targetPortId
      edgeType
      data
      createdAt

    CanvasViewport
      x / y / zoom

    CanvasSelectionState（瞬态 UI 状态）
      selectedNodeIds[]
      selectedEdgeIds[]
      activeTool
      pointerMode
      marqueeRect?

**关键区分：**

- Document/Node/Edge 是可持久化业务状态；
- Viewport 可选择保存为文档偏好，是否跟随用户/窗口分开保存需裁决；
- Selection、hover、当前输入焦点、临时框选、正在拖拽中的坐标是瞬态 UI 状态，不应每一帧写数据库；
- Renderer-specific object（如 React Flow Node 的内部字段或 Pixi DisplayObject）不得进入文档数据库。

### 5.3 节点类型注册

建议节点注册定义至少含：

- typeId；
- currentSchemaVersion；
- runtime validate / parse；
- migrate(fromVersion, payload)；
- serialize / deserialize；
- ports 与输入输出类型声明；
- renderer / inspector component key；
- capability flags（是否可连接、是否可运行、是否含资产引用等）。

每种 Node 的数据载荷需要版本化。加载文档时，先校验文档 schemaVersion，再逐个对 Node payload 执行类型校验/迁移。未知 node type 不应直接丢弃：提供兼容占位和原始 payload 保留，避免用户升级后无法打开旧文档。

### 5.4 Edge / Port 语义

Edge 应引用 Node ID 和 Port ID，而不是渲染坐标。端口需要声明：

- 方向：input / output；
- 数据类型：text / image / reference / task-result 等；
- 连接限制：允许的源/目标类型、单连接或多连接；
- 是否必需、是否可选；
- 版本/兼容性规则。

连接校验发生在领域应用层，渲染引擎只显示可连接/不可连接反馈。首版不把连接本身解释为无限制脚本执行或自动递归调度。

循环规则必须明确：纯引用/组织边可以允许循环吗？任务数据依赖边建议先禁止形成执行环；未来要支持循环节点或迭代工作流，作为独立功能设计。

### 5.5 CanvasEngineAdapter

建议 Adapter 对外只暴露领域相关交互，而不暴露底层库对象：

- mount / dispose；
- setDocumentSnapshot；
- applyDocumentPatch；
- setViewport / fitToContent；
- beginGesture / updateGesture / commitGesture / cancelGesture；
- setSelection；
- hitTest / getVisibleBounds（若引擎需要）；
- onCanvasIntent（用户意图事件）。

Adapter 将引擎内部节点移动、连接或选择转换成明确的领域命令。不要让 Domain 直接调用 React Flow store 或 Pixi Application。

### 5.6 命令与 Undo/Redo

建议所有会改变文档的用户操作转成语义化 Command：

- AddNode / RemoveNode；
- MoveNodes（多选拖动合并为一个命令）；
- ResizeNode；
- AddEdge / RemoveEdge；
- UpdateNodeData；
- GroupNodes / UngroupNodes；
- ReorderNodes；
- ImportAssetReference。

Command 包含稳定 ID、文档 ID、基础 revision、输入数据和可逆变更描述。Undo 生成反向操作，而不是简单把整个 CanvasDocument 深拷贝 N 次。

需要注意：

- 高频鼠标移动只更新临时交互态；在拖动结束时提交一次 MoveNodes；
- 文本编辑可按输入会话合并为一个 UpdateNodeData；
- 删除节点时必须同时处理引用边与撤销数据；
- Undo/Redo 栈属于单文档会话，不应把全部历史当作永久无上限数据；
- 保存历史可以采用“定期 snapshot + revision/command journal”模式，限制 journal 增长；
- 命令必须幂等或基于 revision 检查，避免崩溃恢复重复应用。

**推荐：** 首版先实现内存级语义命令栈和数据变更事务；是否持久化用户 Undo 历史到重启后，由负责人决定。崩溃恢复的数据正确性不能依赖 Undo 历史。

---

## 六、保存、恢复、资产、任务与 Provider 方案

### 6.1 本地存储布局建议

与现有本地优先基线一致：

- SQLite：工作区、项目、Canvas Document/Node/Edge、资产元数据、任务记录、事件、迁移版本；
- 本地文件目录：原始图片/视频/文件、生成产物、缩略图、派生预览；
- Cache：可重建的缩略图、预览、纹理缓存，不作为唯一原始文件来源；
- Backups：定期快照与用户可识别的恢复点。

建议至少具备的逻辑数据实体：

| 实体 | 负责数据 |
|---|---|
| canvas_documents | 文档元数据、schemaVersion、当前 revision、保存时间 |
| canvas_nodes | 节点 ID、typeId/typeVersion、位置/尺寸、JSON payload、任务/资产引用 |
| canvas_edges | 连接源、目标端口、Edge 类型和关系数据 |
| canvas_revisions / canvas_operations | 保存 revision、增量命令/操作日志及 checkpoint |
| assets | Asset ID、hash、路径、MIME、大小、尺寸、来源、状态 |
| asset_references | Asset 被哪些 Node/Task/Project 引用 |
| tasks | Task ID、输入快照、状态、进度、输出引用、错误与重试数据 |
| task_events | 状态变化、进度、取消与恢复事件 |
| schema_migrations | 数据库 schema 迁移记录 |

以上是数据设计建议，不是已创建的 SQLite schema。

### 6.2 SQLite 访问边界

建议 Storage Service 是数据写入唯一协调者：

- Renderer 不直接访问 SQLite；
- 不允许 Canvas、Asset、Task 模块各自随意打开数据库并并发写入；
- SQLite WAL 可以提高读写并发，但仍然是单写者模型；WAL 不支持网络文件系统；
- 数据库必须位于本机 NTFS 工作区，不放 SMB 网络盘或同步盘中的活动数据库；
- 通过 Repository/Storage API 完成事务、迁移、备份和完整性检查；
- Schema migration 必须可追踪、可回滚/恢复并有旧版本数据策略。

当前 better-sqlite3 13.2.0 只是在历史研究文档中出现的候选项；它未进入正式 package.json/lockfile。Electron ABI rebuild、预编译包和 Windows 原生编译条件仍需后续工作包核验，不能在本报告中冻结驱动选择。

### 6.3 自动保存策略

建议采用“内存领域状态 + 单写入队列 + revision 确认”的方式：

1. 用户意图先产生领域命令，内存文档 revision 增加；
2. UI 立刻显示“未保存/保存中”，但不等待磁盘 I/O 才完成拖动；
3. 高频移动在手势结束后合并为一个批量变更；短时间连续属性编辑按事务合并；
4. Storage Service 按 revision 顺序执行事务；
5. 只有服务端回执 revision 不低于当前 dirty revision 时，界面才能显示“已保存”；
6. 保存失败时保留未保存状态并允许重试，不静默回滚用户编辑；
7. 关闭窗口前执行 Save Barrier：等待队列提交、写入完成；超时或失败时明确提示用户。

**时间参数建议先作为测试可调变量，不冻结为产品 SLA。** 可从 500–1000ms 的静默防抖区间开始测试，但持续拖动期间不频繁写数据库；关键结构变更和导入提交应在合理事务点及时保存。

### 6.4 崩溃恢复与备份

建议采用两个恢复层次：

**A. 最后一次成功提交恢复（MVP 必需）**

- 每个 Document revision 在事务内一致写入文档、节点和边；
- SQLite 保证事务提交/回滚；
- 程序再次启动时加载最后一个已提交 revision；
- 未提交事务不应出现半套节点/边关系。

**B. 操作日志和恢复点（建议在 Storage 工作包验证）**

- 对需要更细粒度恢复的场景，将语义命令和 revision 写入操作日志；
- 命令记录与文档变更在同一个数据库事务中提交；
- 启动时检查最新 checkpoint 后是否存在连续、可重放的已提交操作；
- 周期性创建 checkpoint，归档/清理旧命令；
- 每次恢复显示恢复来源和时间，不假装恢复了未持久化的内存操作。

备份建议：

- 自动轮转备份并保留最近若干份；
- 用户可手动创建备份；
- 备份恢复先校验完整性和 schema，再写入隔离临时目录，成功后替换；
- 文件资产和数据库要有同一套备份 manifest/hash，否则只恢复数据库可能留下缺失文件引用；
- 工作区关闭或迁移时先完成写入屏障，不应在后台仍写入时复制数据库文件。

具体快照频率、保留数量、操作日志是否跨重启保存，需要负责人裁决。

### 6.5 Asset 边界

Asset Manager 是文件/素材所有者，Canvas 只保存稳定 Asset ID，不自己拼接或保存任意本机路径。

Asset Manager 职责：

- 用户选择文件并导入；
- 计算 hash、保存元数据；
- 生成缩略图和派生预览；
- 管理原始文件、生成文件和缓存；
- 管理 Asset ↔ Node/Task/Project 引用；
- 提供安全读取/预览 URI；
- 处理文件缺失、格式错误、损坏和重复导入。

删除规则：

- “从画布移除引用”与“从磁盘删除资产”必须是不同操作；
- 存在其他项目/节点/任务引用时，不应物理删除；
- 资产先软删除/移入回收区；
- 只有引用计数为零、超过保留窗口并经明确策略确认后，才允许物理清理；
- 原始文件、缩略图、生成文件要区分生命周期，缓存可重建但原始文件不可被缓存策略误删。

缩略图策略：

- 优先加载视口可见区域和当前缩放等级需要的尺寸；
- 缩放期间显示低分辨率预览，稳定后升级清晰度；
- 通过 hash + variant 缓存；
- 纹理/Blob/临时 URL 要有引用与释放策略；
- 大图解码、格式转换、缩略图生成下沉后台处理，不在 Renderer 主交互线程执行。

### 6.6 Task 与 CanvasNode 边界

Task Engine 是任务状态权威来源；节点只引用 Task ID 并展示投影状态：

- ModelTaskNode 保存用户提交的任务参数快照、输入 Asset/Node 引用、模型能力 ID 和 taskRef；
- Task 记录 taskId、任务类型、输入快照、Provider/Model ID、排队/运行状态、进度、输出 Asset ID、失败码、重试和成本信息；
- task_events 保存状态变化；
- Task Engine 发布进度事件，Canvas UI 订阅与当前文档关联的任务事件；
- 节点删除不应自动取消已提交任务；用户必须明确决定“仅删除节点”还是“同时取消任务”；
- 任务成功后由 Asset Manager 登记输出文件，Task 输出引用 Asset ID，Canvas 更新节点状态投影。

建议任务状态至少区分：

queued / running / succeeded / failed / cancelled / interrupted / reconcile_required。

尤其是可能产生费用的任务，网络超时不等于服务端未执行；状态未知时不得盲目重试。Provider 返回的任务状态由 Task Engine 归一化，Canvas 不自行轮询供应商 URL。

### 6.7 Provider 边界

Provider Center 管：

- Provider Adapter；
- Model Capability Registry；
- 请求/响应字段映射；
- 超时、限流、错误分类和任务状态查询；
- 成本/额度字段（在可得时）；
- 凭证引用和配置状态。

Canvas 不负责：

- 保存明文 API Key；
- 写供应商 URL 并直接 fetch；
- 直接拼供应商原生请求；
- 直接判断供应商异步状态；
- 通过本地持久化节点数据记录凭证。

首阶段可以使用 Mock Provider 测试任务链。真实模型 API、真实中转站、真实密钥在本工作包禁止触碰，也未获后续工作授权。

---

## 七、Electron 进程与模块边界

### 7.1 进程职责建议

| 层/进程 | Canvas 相关职责 | 明确不承担 |
|---|---|---|
| Renderer | Canvas 页面、工具栏、节点视觉、视口手势、选择、Inspector、快捷键、轻量 UI 状态 | 直接访问 Node FS/SQLite、保存密钥、长时间图像处理、模型请求 |
| Preload | 仅公开窄的、类型化的 Canvas/Asset/Task API；请求参数严格 Schema | 暴露原始 ipcRenderer、通用 invoke(channel)、Node API 或任意文件路径 |
| Electron Main | 应用/窗口生命周期、打开文件对话框、IPC Sender/Frame/权限校验、后台进程生命周期、必要的系统能力路由 | Canvas 每帧渲染、复杂节点领域规则、批量图片转换、Agent 长循环 |
| Utility Process | Storage/Asset/Task 服务、数据库访问、文件扫描、图片解码/缩略图、下载、可崩溃/耗时工作 | 直接控制 React UI、绕过权限读取用户任意目录、无预算网络请求 |
| Worker Threads（可选） | Utility 内部 CPU 密集计算，如哈希/纯计算/部分图像运算 | 默认承载所有 I/O；跨模块数据所有权 |
| Provider Adapter | 在受控后台进程中处理外部模型协议和密钥引用 | Renderer 调用、绕过 Task Engine 的外部收费请求 |

### 7.2 建议依赖方向

Canvas UI → Canvas Application/Domain → Canvas Repository Interface

Canvas Application → Asset Public API

Canvas Application → Task Public API（只请求创建任务、取消、订阅状态）

Task Engine → Provider Adapter

Storage/Asset/Task 的具体实现 → Repository / File Storage / Utility Process

Main → IPC Gateway / Window / Process Supervisor

Preload → 明确 DTO 和白名单 API

不允许：

- Provider 导入 Canvas UI；
- Canvas 直接操作 Asset 私有数据库表；
- Renderer 导入 Main/Utility 内部文件；
- Asset Manager 把 Task 业务逻辑塞进文件存储；
- Main Process 成为所有领域逻辑的单体；
- Utility Process 直接向 UI 操作 React Store；
- 各模块通过互相深层 import 形成循环依赖。

### 7.3 IPC 安全设计

每个 Canvas API 应按业务动作设计白名单通道，例如：

- canvas:document:open / create / close；
- canvas:document:save；
- canvas:command:apply；
- asset:import / asset:get-preview；
- task:create / task:cancel / task:subscribe。

这里只是命名示例，不是批准的最终通道清单。

每个通道需要：

1. Zod 或同等 Schema 验证参数结构、字段范围、字符串长度、数组数量和文件大小；
2. 校验 webContents、mainFrame、origin 和调用权限；
3. 按项目/工作区作用域检查资源归属；
4. 使用明确的 requestId、timeout、cancelId 和错误码；
5. 大消息或流式进度使用受控 MessagePort/事件，不传输原始大图片字节；
6. 限制事件频率、排队与背压，防止高频 pointer event 通过 IPC 逐帧传递；
7. 只向 Renderer 返回需要展示的 DTO，不返还密钥、物理凭证或未经授权的绝对路径；
8. 记录脱敏诊断，避免把用户作品、文件隐私和授权信息写日志。

主进程应继续维持当前 Sender/Frame 校验、CSP、禁止外部导航和新窗口策略。新增 API 不能让安全边界因为功能扩展而放松。

### 7.4 高频交互的通信方式

节点拖动、框选和视口变化属于 Renderer 高频交互，不应该每一帧跨 IPC 写数据库。

建议流程：

- 手势期间只修改 Renderer/Engine 的瞬态状态；
- 手势结束后产生一个领域命令；
- 命令按批次发送 Storage/Domain；
- 后台提交后返回 revision；
- UI 根据 revision 更新保存状态。

Asset 读取、Task 进度、文档保存属于后台消息，使用低频、结构化事件；不发送每次鼠标移动事件。

---

## 八、性能验证方案（未实测）

### 8.1 当前性能证据状态

**当前没有任何 JY-OS Canvas 性能实测数据。**

已存在的历史证据是 Stage 0 Electron 桌面容器 Spike 的启动/内存与 Utility Process 模拟任务记录。这些结果只说明历史桌面壳/模拟任务验证，不代表 Canvas 的节点渲染性能，不得引用为 React Flow 或 PixiJS 结果。

本次没有：

- 安装 @xyflow/react 或 pixi.js；
- 创建 Canvas prototype；
- 运行 Electron Canvas；
- 测量 FPS/输入延迟/显存/内存；
- 运行 100/500/1000/3000 节点测试。

因此所有 Canvas 性能结论为 NOT RUN / NOT VERIFIED。

### 8.2 测试硬件与环境基线

Stage 0 已记录负责人批准的性能参考机 R1：

- Windows 11 Pro Build 26200；
- Intel Core i9-11900，8 核 / 16 线程；
- RAM 31.72 GB；
- NVIDIA RTX 3070 Ti，8 GB 显存，驱动 610.88；
- Samsung NVMe SSD；
- 1920×1080；
- Console 会话；
- 存在虚拟显示适配器，电源计划未知。

这是可供后续基准工作的参考机档案，不表示本次在该机器运行了测试。测试报告必须记录当次实际显示设备/会话，并继续保留“电源计划未知”，不能自行假定为物理直连显示或某种电源模式。

### 8.3 强制节点规模与数据集

| 档位 | 性质 | 必测内容 |
|---|---|---|
| 100 nodes | 强制 | 基础功能、操作正确性、初始性能基线 |
| 500 nodes | 强制 | 日常中型画布交互、缩略图加载、连接/框选 |
| 1000 nodes | 强制 | 高负载交互、渲染更新、内存与恢复 |
| 3000 nodes | 可选探索 | 压力与边界探索，不作为首版承诺 |

同一数据集必须供所有候选引擎使用。建议使用固定 seed 生成 JSON Fixture：

- 轻量文本节点；
- 混合节点（Text/Image/Reference/Task/Output/Group）；
- 媒体密集节点（固定数量图片缩略图、固定尺寸与格式）；
- 不同连线密度（例如低连接密度与较高连接密度两组）；
- 不同视口可见比例（绝大多数在视口内 / 只有部分节点在视口内）。

数据比例、图片规格、节点尺寸和边数应在技术验证任务书中冻结，不能在不同引擎之间改变数据难度。

### 8.4 统一操作场景

每个档位至少执行：

1. 冷打开文档和首次布局；
2. 平移画布并连续操作；
3. 放大、缩小、适配视图；
4. 单节点移动，其他节点应尽量保持稳定；
5. 多节点框选和多选拖动；
6. 连线、断开连接、边命中和删除；
7. 选择节点并打开 Inspector；
8. 创建/删除节点；
9. Undo/Redo；
10. 滚动/缩放期间图片缩略图按需加载；
11. 保存、重新打开；
12. 连续导入素材并自动保存；
13. 运行 Mock Task 时持续拖动/缩放画布；
14. 长时间保持视口切换，检查纹理/内存是否持续增长。

每个操作应自动化或有稳定的人工步骤；对项目打开、素材导入、自动保存至少做 10 次重复测量。每条路线使用相同操作顺序和数据。

### 8.5 必须采集的指标

| 指标 | 测量目的 |
|---|---|
| Input-to-paint latency P50/P95 | 输入到屏幕反馈延迟 |
| Frame time / dropped frames | 拖动、缩放期间的绘制稳定性；记录 16.7ms 帧预算和长帧 |
| Visible node count / rendered object count | 验证视口裁剪与虚拟化效果 |
| React render count / affected component count | 检查一次节点拖动是否造成大面积重渲染 |
| CPU / GPU 使用率 | 区分 CPU 命中测试、React 更新和 GPU 绘制压力 |
| Renderer / Utility / Main process memory | 分进程看 Working Set 与 Private Bytes，避免只报总数掩盖归属 |
| GPU texture / decoded image memory | 检查图像缩略图与纹理泄漏 |
| Document open P50/P95 | 打开 100/500/1000 节点文档耗时 |
| Autosave latency | 从用户操作结束到数据库确认 revision 的耗时 |
| Restore latency / data integrity | 重新打开和崩溃恢复的时间与完整性 |
| Asset thumbnail latency | 缩略图首次可见、升级分辨率、资源释放时间 |
| Long-running stability | 长时间缩放/切换视口后内存是否持续攀升 |

### 8.6 测试公平性要求

- 同一 Windows、Electron、React、Node、GPU 驱动与分辨率；
- 同一数据集、图片格式、尺寸、压缩程度和连接密度；
- 使用生产构建或一致的非 HMR 运行模式；不能用一个方案的 dev server 与另一个方案的 release build 比较；
- 先预热，再执行固定轮次，报告样本数、P50/P95/最大值和原始日志；
- 所有引擎实现同一最小交互集，不允许 Pixi 只画空图、React Flow 却承担完整 Inspector；
- 对图片加载和纹理释放使用相同的 Asset fixture；
- 性能数据记录虚拟显示适配器和 Console/RDP 状态；
- 任何单次测量只能作为观察，不作为选择依据。

### 8.7 验收阈值如何制定

当前架构文件没有经过 Canvas 实测的绝对 FPS、P95 延迟或内存阈值。本报告不虚构数值。

建议 UI-04-TECH 先完成三路线测量，再由负责人结合目标机器、业务复杂度、低配用户比例制定：

- 基础可用阈值；
- 500 节点的常规工作负载目标；
- 1000 节点的压力容忍目标；
- 是否必须支持 3000 节点；
- 图片纹理内存预算；
- 保存和恢复的 P95 目标。

若 1000 节点数据无法达到阈值，先区分瓶颈来自 React 更新、DOM 数量、Edge 命中、图片解码、GPU 上传或数据层保存；不要直接把“换 Pixi”当作无证据的修复结论。

---

## 九、后续实施工作包建议

### 9.1 建议顺序

| 顺序 | 建议编号 | 类型 | 目标 | 前置依赖 |
|---|---|---|---|---|
| 1 | UI-04-TECH | 技术验证 | 用相同场景比较 React Flow、PixiJS、混合渲染；真实测 100/500/1000，3000 可选 | 本报告经负责人审查并单独授权 |
| 2 | UI-04-DOMAIN | 领域设计/契约 | 定义 Document/Node/Edge/Port/Command/SchemaVersion/Engine Adapter | UI-04-TECH 取得候选适配器边界；负责人裁决 |
| 3 | UI-04-STORAGE | 数据与资产设计/实现 | Workspace DB、文档保存、Asset 引用、缩略图、备份恢复、迁移 | UI-04-DOMAIN |
| 4 | UI-04-MVP | 正式 Canvas UI | CanvasPage 接入 UI-03 ModuleHost；基础节点、连线、视口、选择和 Undo/Redo | UI-04-TECH + DOMAIN；存储接口有明确合同 |
| 5 | UI-04-TASK | Mock Task/Provider 接入 | 任务状态、取消、进度、输出引用、未知收费状态语义；先 Mock | Task/Asset 契约 |
| 6 | UI-04-PERF | 稳定性强化 | 重复性能阶梯、恢复、资源释放、内存/纹理与错误恢复 | MVP + Storage + Task 基本闭环 |

工作包之间应逐项验收，不能把“画布视觉可见”当成自动保存、任务服务或真实模型接入已经完成。

### 9.2 Stage 0 WP-02 的沿用建议

历史 Stage 0 任务书已经定义 WP-02：React Flow 类方案与 PixiJS 类方案，统一测试 100/500/1000 节点，覆盖缩略图、拖动、框选、缩放、平移、选择、Undo/Redo、视口裁剪和状态更新粒度。该 WP-02 在现有交付记录中未见正式 Canvas Benchmark 交付。

但项目已于 2026-11-28 完成 Stage 0 → Stage 1 转换。为避免在 Stage 1 混用历史 Stage 0 编号，**建议新建独立工作包 UI-04-TECH，并在任务书中明确“承接历史 WP-02 的未完成验证目标”**。

备选：若负责人希望保持原始 Stage 0 工作包追踪，可显式书面重启 WP-02，但必须更新它的阶段归属、基线、允许修改路径和验收范围；不能仅口头把 WP-02 当作已授权任务。

本次没有启动 WP-02，也没有启动 UI-04-TECH。

### 9.3 各工作包通用交付门槛

- 明确允许修改路径，Canvas prototype 与正式 apps/desktop 产品代码分离；
- 固定依赖版本、许可证、用途和许可证声明策略；
- 测试使用 Mock 数据/Provider，不访问真实中转站；
- 领域模型对引擎中立，数据迁移策略可复现；
- 所有关键交互有单元/集成/Windows Electron E2E；
- 性能报告记录机器、系统、数据集、测量脚本、样本数和原始日志；
- 保存/恢复和 Asset 引用保护经过异常退出测试；
- 任务取消、超时、重复请求、未知费用状态经过 Mock 测试；
- Handoff 区分代码、自动化测试、实机 GUI 和性能实测。

---

## 十、关键决策建议与负责人待裁决问题

### 10.1 决策建议表

| 决策项 | 推荐方案 | 备选 | 不推荐 | 证据强度 | 待验证 |
|---|---|---|---|---|---|
| 初始渲染引擎 | 先验证 @xyflow/react + Adapter | PixiJS 或混合 | 没有基准就直接冻结 Pixi/混合 | 官方功能与指南 + 推断 | 100/500/1000 实测 |
| 领域模型 | JY-OS 自有中立 Canvas Domain | DTO/Repository 按模块实现 | 持久化 React Flow/Pixi 内部对象 | 冻结基线明确支持 | 正式类型/Schema 验证 |
| 连线语义 | MVP 有限类型端口和引用关系 | MVP 先只做节点组织，后补连接 | 连接即自动执行任意工作流 | 产品路线/架构推断 | 用户流程/执行语义 |
| Undo/Redo | 语义命令 + 批量合并 | 持久化 command journal | 每帧复制整个文档快照 | 冻结基线性能原则 | 内存/恢复与成本 |
| 保存恢复 | SQLite 单写者 + revision + save barrier | checkpoint + 操作日志 | Renderer 直接写 DB | 冻结架构与 SQLite 官方 | 驱动 ABI/崩溃恢复 |
| Asset | Asset ID + Reference 表 + 软删除 | 纯文件路径映射（限小型初期） | Node 直接保存任意物理路径 | 冻结基线 | 文件事务/导入失败处理 |
| Task | Task Engine 为状态权威，Canvas 展示投影 | 首版仅 Mock Task | Canvas UI 直接调 Provider | 冻结基线安全原则 | Utility Process 服务化 |
| 后台进程 | Main 调度，Utility Process 承载可崩溃服务；CPU 子任务视情况用 Worker Thread | 独立子进程 | 长任务放 Renderer/Main | Electron 官方 + 历史 Spike | 正式 app 包内启动/退出验证 |
| 编号 | 新建 UI-04-TECH 承接旧 WP-02 目标 | 正式重启 WP-02 | 无记录复用旧编号 | Stage1/Stage0 基线 | 负责人决定 |
| Node 类型范围 | 首版 Text/Image/Reference/ModelTask/Output/Group | Video/Agent 类型仅预留 | 首版接入完整 Agent/Video 工作流 | 基线文档内部阶段安排 | 负责人裁决 |

### 10.2 负责人需要回答的问题

1. 是否接受“@xyflow/react 先行验证，PixiJS 对照，混合作为条件性候选”的技术验证顺序？
2. 是否保留 xyflow 官方 attribution，还是商业化时预算订阅以移除 attribution？
3. 首版连线是否仅用于文本/图片/参考图到 ModelTask 的输入关联，不自动运行整张图？
4. 首版 Node 类型是否按 Text/Image/Reference/ModelTask/Output/Group 实现；VideoNode/AgentTaskNode 延后激活？
5. Viewport 是否跟文档一起持久化，还是按用户/窗口保存个人视图？
6. 是否需要持久化 Undo/Redo 跨重启历史，还是只要求已提交文档状态在重启后恢复？
7. 自动保存的防抖区间、备份保留数量、操作日志保留策略由谁在后续 Storage 任务中裁决？
8. SQLite 驱动是否继续以 better-sqlite3 为候选，还是要求同时比较 node:sqlite 等方案；是否授权后续验证 Electron ABI/native rebuild？
9. 是否采用 Utility Process 作为唯一数据库写入者/Asset/Task 服务宿主，或按 Storage/Task 拆不同后台进程？
10. 历史 Stage 0 WP-02 是归档并由 UI-04-TECH 承接，还是正式重启为 Stage 1 工作包？
11. 100/500/1000 节点性能目标阈值应先由实测数据建立，还是负责人希望在技术验证任务书中先设交互目标？
12. 是否授权下一工作包 UI-04-TECH？本报告没有执行任何下一工作包。

---

## 十一、已知风险与缓解建议

| 风险 | 可能影响 | 缓解/验证建议 |
|---|---|---|
| 没有 Canvas 产品代码或性能数据 | 目前不能确定引擎是否满足实际交互 | 统一数据集做三路线对比，先不冻结 |
| React Flow 节点拖动导致更新范围扩大 | 500/1000 节点操作延迟和重渲染 | Memoize custom node/edge/callback，隔离 selection store，记录组件更新次数 |
| PixiJS 只解决视觉渲染，不解决完整编辑器语义 | 首版需要自建节点/边/焦点/Undo/Inspector，实施量上升 | 只在实测有收益时引入；保留 DOM 交互 |
| 混合方案事件和焦点同步复杂 | 框选/拖动/输入框/Tab 导航相互干扰 | 专门制定 pointer arbitration、coordinate adapter、a11y contract 并进行 GUI 测试 |
| 大图/视频解码和纹理泄漏 | GPU 显存持续增长或切换视口卡顿 | Asset缩略图分级、可见区域加载、Texture引用计数和分帧释放 |
| 领域模型与引擎对象耦合 | 未来更换引擎需要迁移全部文档 | 不持久化任何渲染库对象，Adapter隔离 |
| 自动保存与文件导入不是单一事务 | 数据库引用存在但文件不存在，或文件已写入无数据库记录 | 临时文件+校验+原子重命名+导入状态/清理机制 |
| 节点引用的Asset被提前删除 | 重新打开文档丢失媒体 | Asset Reference表、软删除、引用检查和回收机制 |
| Task超时后盲目重试 | 重复生成/重复收费 | reconcile_required 状态、幂等键和用户确认 |
| Utility Process 数据库访问设计不清 | 多进程写冲突、退出时丢失写入 | 单写入者、事务、requestId、save barrier和崩溃恢复测试 |
| SQLite原生依赖 ABI/rebuild | Windows开发/打包失败 | 独立验证 Electron ABI/prebuild/干净机安装；不提前安装工具链 |
| Canvas性能阈值没有实测依据 | 验收标准可能失真 | 用 R1 建基线后负责人冻结阈值 |
| 参考机有虚拟显示适配器 | GPU结果可能被错误推广 | 每次记录显示输出和会话，后续增加真实目标设备复测 |
| 依赖版本漂移 | 本次调研结论过时 | 技术验证任务开始前重新核对 npm、官方文档与许可 |

### 11.1 当前明确未验证项

- @xyflow/react 13.0.3 在当前 Electron 45 / React 19 / Vite 8 正式应用中的构建兼容；
- PixiJS 8.23.0 在正式 Electron 窗口中的 WebGL 初始化、显存和设备恢复；
- 两种路线的节点/边/缩略图负载；
- 100/500/1000/3000 节点的任何性能结果；
- SQLite 驱动的 Electron ABI、数据库迁移、WAL/备份/崩溃恢复；
- Canvas 任务取消/重启恢复与真实 Provider 适配；
- Canvas 的键盘/屏幕阅读器实机交互；
- 混合渲染中坐标与事件同步。

---

## 十二、官方资料与仓库证据索引

### 12.1 仓库现状

| 文件 | 关键用途 |
|---|---|
| AGENTS.md | 项目角色、安全、模块依赖、测试和 Git 规则 |
| docs/project-governance/JY-OS-产品布局与工程规范基线-v0.1.md | 产品目标、UI/性能/本地优先原则 |
| docs/project-governance/JY-OS-新一代技术架构总设计书-v0.1.md | Canvas/Asset/Task/Provider/进程/存储总体架构建议 |
| docs/architecture/stage0/technology-research.md | xyflow/Pixi候选技术资料与旧性能测试计划 |
| docs/architecture/stage0/compatibility-matrix.md | 候选版本快照，不是当前正式依赖 |
| docs/architecture/stage0/dependency-license-inventory.md | 依赖候选与许可证注意事项 |
| docs/architecture/stage0/reference-machine-profile.md | 负责人批准的 R1 性能参考机 |
| docs/architecture/stage0/handovers/WP01-handoff.md | 历史 Electron/Utility Process 验证范围和结果 |
| docs/architecture/stage1/STAGE1-TRANSITION.md | Stage 0→Stage 1 转换和冻结边界 |
| docs/architecture/stage1/handovers/UI-01-Handoff.md | UI-01 工作台与交互基线 |
| docs/architecture/stage1/handovers/UI-02-R1-Handoff.md | Renderer MIME 修复和 Windows 用户实机确认 |
| docs/architecture/stage1/handovers/UI-03-Handoff.md | Module Registry/ModuleHost 接入框架 |
| apps/desktop/src/renderer/state/moduleRegistry.ts | canvas planned 模块元数据 |
| apps/desktop/src/renderer/pages/registry.ts | 当前页面注册 |
| apps/desktop/src/renderer/components/shell/ModuleHost.tsx | 当前统一页面宿主 |
| apps/desktop/src/main/main.ts | 当前 Main 安全边界和单一 Ping IPC |
| apps/desktop/src/preload/preload.ts | 当前唯一 ping API |
| apps/desktop/src/shared/contracts.ts | 当前 IPC 类型契约 |
| apps/desktop/package.json | 当前真实依赖 |
| apps/desktop/pnpm-lock.yaml | 当前锁定依赖事实 |

### 12.2 框架与引擎官方来源

1. @xyflow/react npm 包/版本/许可证：https://www.npmjs.com/package/@xyflow/react
2. React Flow 性能指南：https://reactflow.dev/learn/advanced-use/performance
3. React Flow 可访问性与键盘操作：https://reactflow.dev/learn/advanced-use/accessibility
4. React Flow API：https://reactflow.dev/api-reference/react-flow
5. xyflow GitHub 许可证与 attribution 说明：https://github.com/xyflow/xyflow
6. PixiJS npm 包/版本/许可证：https://www.npmjs.com/package/pixi.js
7. PixiJS 渲染器说明：https://pixijs.com/guides/components/renderers/
8. PixiJS 性能建议：https://pixijs.com/8.x/guides/concepts/performance-tips
9. PixiJS Events/Hit Testing：https://pixijs.com/8.x/guides/components/events
10. PixiJS Accessibility：https://pixijs.com/8.x/guides/components/accessibility

### 12.3 Electron / SQLite 官方来源

1. Electron Process Model / Preload / Utility Process：https://www.electronjs.org/docs/latest/tutorial/process-model
2. Electron utilityProcess API：https://www.electronjs.org/docs/latest/api/utility-process
3. Electron Context Isolation：https://www.electronjs.org/docs/latest/tutorial/context-isolation
4. Electron Security：https://www.electronjs.org/docs/latest/tutorial/security
5. SQLite WAL：https://www.sqlite.org/wal.html

---

## 十三、最终建议

建议负责人先裁决后续技术验证的目标和工作包编号，再授权 UI-04-TECH。该验证必须先做一致的数据模型和操作脚本，然后测三条路线；只有拿到同一场景的运行数据，才冻结渲染引擎和性能预算。

本报告中的 Canvas 领域模型、MVP节点范围、数据保存结构、进程边界和工作包顺序均是建议或概念设计，不是已经实现、运行、验证或由负责人批准的最终方案。

**本工作包只完成技术摸底与文档交付；没有 Canvas 编码、没有创建技术验证原型、没有运行 Canvas 性能测试、没有接入真实模型服务，也没有启动下一工作包。**
