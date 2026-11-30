# UI-04-ARCH Handoff：AI 无限画布架构摸底

- 工作包：UI-04-ARCH
- 状态：研究和文档交付完成，等待项目负责人独立审查
- 仓库：sdssdfegg/JY-OS
- 基线分支：feat/ui-03-module-framework
- 基线 Commit：069c4b8ac62ad04e00930d850223aa0061476a31
- 目标分支：docs/ui-04-canvas-architecture-discovery
- 目标分支初始 HEAD：f2e3301cdea9a927730bab7ff11149e9dc4db5cc
- 主报告提交：09e25b2a12a62c1f439ced75cd21a4c3e484e89b
- 最终 Handoff 提交 SHA：以本文件提交后目标分支 HEAD 为准，并在执行反馈中回报
- 日期：2026-11-30

## 1. 本次交付

本工作包只新增两份 Markdown：

1. docs/architecture/stage1/research/UI-04-Canvas-Architecture-Discovery.md
2. docs/architecture/stage1/handovers/UI-04-ARCH-Handoff.md

主报告链接：

https://github.com/sdssdfegg/JY-OS/blob/docs/ui-04-canvas-architecture-discovery/docs/architecture/stage1/research/UI-04-Canvas-Architecture-Discovery.md

主报告提交链接：

https://github.com/sdssdfegg/JY-OS/commit/09e25b2a12a62c1f439ced75cd21a4c3e484e89b

未修改产品代码、配置、依赖、锁文件、既有治理文件或任何原型；没有创建 Canvas UI、Canvas Store、领域模型代码、IPC 代码或基准测试脚本。

## 2. 分支基线核验

提交前置核验：

- 目标分支初始 HEAD 与任务书指定基线分支 HEAD 关系已核实；
- feat/ui-03-module-framework HEAD 与指定基线 069c4b8... 一致；
- 目标分支 merge-base 等于指定基线；
- 初始目标分支相对基线 ahead 1 / behind 0；
- 唯一已有文件差异是本次 UI-04-ARCH 任务书新增。

主报告提交后，目标分支从任务书 commit 快进到主报告 commit。Handoff 提交后最终 HEAD 以远程 ref 回读为准。

## 3. 研究结论摘要

### 当前正式应用状态

- Canvas 入口已存在，但 moduleRegistry 中仍标记 planned 且 pageKey 指向 placeholder；
- UI-03 ModuleHost、Page Registry 和 Canvas 模块注册点已经存在；
- 正式 apps/desktop 没有 Canvas Document/Node/Edge/Viewport/Selection、Undo/Redo、自动保存、Asset Manager、Task Engine 或 Provider Adapter；
- Main 只注册 Ping IPC，Preload 只暴露 ping()；
- 历史 WP-01 prototype 曾验证 Electron Utility Process 的模拟任务完成/取消，但不是正式 app 的 Canvas 实现，也不是 Canvas 性能结果；
- 当前正式 package.json / pnpm-lock.yaml 未包含 @xyflow/react、pixi.js、Zustand 或 better-sqlite3。

### MVP 建议

推荐单用户、本地优先节点画布：文档打开/保存、无限平移缩放、节点添加/移动/选择/删除、有限类型端口连线、分组、Undo/Redo、图片/参考图/文本/任务/输出节点、Asset 引用、Mock Task、重启恢复和基础错误状态。

首版先激活 Text/Image/Reference/ModelTask/Output/Group。VideoNode/AgentTaskNode 可预留类型但延后真实实现，待负责人裁决。

### 渲染引擎建议

推荐 @xyflow/react 先行验证，PixiJS 同一数据集对照，混合渲染只有在单一方案实测存在明确瓶颈时再做。

官方资料快照（2026-11-30）：
- @xyflow/react 13.0.3，MIT；
- pixi.js 8.23.0，MIT；
- React Flow 官方明确提醒节点拖动会导致频繁状态更新，需要限制不必要重渲染；
- PixiJS 当前生产建议 WebGL/WebGL2，WebGPU 为实验性；
- PixiJS 的命中测试和无障碍需主动设计，不能只以 GPU 渲染能力推断编辑器整体性能。

### 领域模型建议

以 JY-OS 自有 CanvasDocument / Node / Edge / Port / Viewport / Command / Revision / SchemaVersion 为领域结构。渲染引擎通过 CanvasEngineAdapter 适配；不把 React Flow/Pixi 内部对象持久化。

### 保存与恢复建议

SQLite 保存结构化文档、节点、边、Asset/Task 引用和迁移版本；本地文件系统保存原始媒体、生成结果和缩略图。单写者 Storage Service、revision、事务、自动保存、Save Barrier、操作日志/checkpoint、备份恢复建议见主报告。

Asset Manager 用 Asset ID 管资源和引用；Task Engine 管任务状态、取消、恢复、进度；Provider Center 管能力和请求适配。Canvas 不能直接访问模型 API 或密钥。

### 性能计划

强制档 100/500/1000 节点，3000 可选探索。统一数据集覆盖不同节点/连线/图片缩略图负载和相同交互操作；采集输入到绘制延迟、P50/P95、帧耗时、CPU/GPU、进程内存、纹理占用、文档打开、自动保存、恢复、缩略图加载和长时间稳定性。性能阈值待负责人基于 R1 实测建立。

## 4. 后续工作包建议

推荐新建独立 Stage 1 工作包 UI-04-TECH，承接历史 Stage 0 WP-02 未完成的验证目标；之后再做 UI-04-DOMAIN、UI-04-STORAGE、UI-04-MVP、UI-04-TASK、UI-04-PERF。

备选是负责人正式重启 WP-02 并明确更新阶段、基线和权限。本次没有启动 WP-02 或 UI-04-TECH。

## 5. 负责人待裁决事项

1. 是否认可 @xyflow/react 作为首要候选验证路线，PixiJS 作为对照；
2. 是否需要保留 xyflow attribution；
3. 首版连线是否只表达输入/引用关系，不自动执行整张图；
4. 是否接受首版先激活 Text/Image/Reference/ModelTask/Output/Group；
5. Viewport 是否随文档保存；
6. Undo/Redo 是否要求跨重启持久化；
7. SQLite 驱动、Utility Process 存储服务部署与原生 ABI 验证方向；
8. 历史 WP-02 是归档后由 UI-04-TECH 承接，还是负责人正式重启 WP-02；
9. 是否授权 UI-04-TECH。

## 6. 测试及证据状态

| 项目 | 状态 | 说明 |
|---|---|---|
| AGENTS.md 与 UI-04 任务书读取 | PASS | 已完整远程读取 |
| 分支/基线/merge-base核验 | PASS | GitHub Ref/Compare |
| 源码和治理文件现状检查 | PASS（远程静态盘点） | 不是运行测试 |
| 官方包版本与许可证快照 | PASS（官方资料核对） | 仅包元数据，不代表安装 |
| Canvas 编译/构建 | NOT RUN | 本任务只读研究，不写代码 |
| Canvas Electron GUI | NOT RUN | 未创建原型或页面 |
| 100/500/1000节点性能 | NOT RUN | 未创建原型/基准测试代码 |
| 3000节点探索 | NOT RUN | 可选档，未运行 |
| SQLite 保存/崩溃恢复 | NOT RUN | 产品代码尚未实现 |
| 真实 Provider/API 请求 | NOT RUN（禁止） | 未调用真实模型、中转站或密钥 |

没有伪造截图、运行日志、FPS、内存、交互延迟或构建结果。

## 7. 禁止事项自检

- 只新增授权的两个 Markdown：是；
- 没有修改 apps/**：是；
- 没有修改 prototypes/**：是；
- 没有修改 tests/**：是；
- 没有修改 package.json/lockfile/依赖：是；
- 没有修改 AGENTS.md/README/冻结治理文件：是；
- 没有创建技术验证原型或 Canvas 产品代码：是；
- 没有调用模型 API/访问中转站/读取密钥：是；
- 没有访问 JY-Canvas/DX-OS 源码：是；
- 没有创建其他分支或修改 main：是；
- 没有创建正式 ADR：是；
- 没有启动 WP-02/UI-04-TECH：是。

## 8. 风险与停止点

主要风险是没有真实 Canvas 基准，任何引擎性能优劣都不能现在下结论。官方资料和现有治理文档只支持候选分析与验证方案。

本 Handoff 提交完成后立即停止，等待 ChatGPT 项目负责人独立审查。不得继续开发 Canvas、不得创建 prototype、不得启动下一工作包。
