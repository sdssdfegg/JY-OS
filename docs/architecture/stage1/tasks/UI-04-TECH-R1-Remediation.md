# UI-04-TECH-R1 补全任务书：三路线交互对等与 Windows 自动化修复

- 工作包：UI-04-TECH-R1
- 所属工作包：UI-04-TECH
- 项目：JY-OS
- 日期：2026-11-30
- 状态：负责人书面授权执行
- 仓库：`sdssdfegg/JY-OS`
- 当前基线分支：`spike/ui-04-tech-canvas-engine-validation`
- 当前基线 Commit：`f7534eb31cd897bbbf5fdae6976c9c0bc7a0dbd4`
- 唯一目标分支：`spike/ui-04-tech-canvas-engine-validation`
- 目标：修复现有技术原型和 CI，补齐三路线最低交互对等性，取得真实 Windows 自动化证据；不选择或冻结最终引擎。

## 一、负责人已作出的裁决

产品方向仍为：**自由创作是基础，节点关系是可选增强**。同一画布中，节点可以独立存在，也可以通过连接表达输入、引用或任务关系；首轮不自动执行整张工作流。

UI-04-TECH 当前状态为 **NOT PASS / 部分完成**。本任务是原工作包的补全，不是正式 Canvas 产品开发。

负责人独立核验确认：
- 目标分支当前 HEAD 为 `f7534eb31cd897bbbf5fdae6976c9c0bc7a0dbd4`，相对指定 UI-04-ARCH 基线 ahead 38 / behind 0，merge-base 正确。
- 当前分支修改范围位于已授权的隔离原型、指定 Workflow、任务报告和 Handoff；main HEAD 核验为 `44127a3ae7f25307af3844c178a6c0063eb3f68a`，未修改。
- GitHub Actions 已有 5 次运行记录；最近一次 run `46366422450` 在 Setup Node 失败，日志为 `Unable to locate executable file: pnpm`，后续步骤全部跳过。当前分支最终提交的报告文字更新不改变该失败结论。
- 当前 pnpm-lock.yaml 只有空 importers，不是完整依赖锁文件。
- 三路线功能不对等；当前 E2E 仅为页面冒烟检查，不构成交互公平性或性能证据。

## 二、执行范围和分支约束

只允许在当前目标分支继续提交，不创建新分支，不切换到其他分支。

允许路径：
1. `prototypes/canvas-engine-spike/**`
2. `.github/workflows/ui04-tech-canvas-engine-validation.yml`
3. `docs/architecture/stage1/research/UI-04-TECH-Canvas-Engine-Validation-Report.md`
4. `docs/architecture/stage1/handovers/UI-04-TECH-Handoff.md`
5. 本任务书：`docs/architecture/stage1/tasks/UI-04-TECH-R1-Remediation.md`（本次负责人授权新增）

禁止：
- 修改 `apps/desktop/**`、根 package/workspace/lockfile、AGENTS.md、README.md。
- 修改 UI-01/UI-02/UI-03 已验收实现、main、WP-01 或 UI-00 冻结原型。
- 接入真实 Provider、模型 API、中转站、MCP、用户密钥或产生任何付费请求。
- 把原型接入正式产品，创建正式 CanvasPage、正式 Store、正式 IPC、正式数据库 Schema 或正式 Provider。
- 用静态画面、工具栏按钮或报告文字代替真实交互实现。
- 降低原任务书最低验收项而不报告 BLOCKED。

## 三、P0：修复 Windows CI 并生成真实锁文件

### 3.1 修复 pnpm 初始化顺序

当前 Workflow 的 `actions/setup-node@v4` 配置了 `cache: pnpm`，但此时 runner 尚未安装/激活 pnpm，导致 Setup Node 在 Corepack 启用步骤之前失败。

采取一种可靠方案：
- 方案 A：先使用稳定的 pnpm/action-setup 安装任务指定版本，再运行 setup-node 的 pnpm 缓存；
- 或方案 B：setup-node 暂不启用 pnpm cache，先执行 Corepack enable/prepare 并核对 pnpm 版本，再安装依赖。

不得保留“setup-node 先要求 pnpm、后续步骤才启用 pnpm”的顺序。

### 3.2 完成真实依赖锁定

- 在 `prototypes/canvas-engine-spike/` 内生成与 package.json 完整匹配的 pnpm-lock.yaml。
- lockfile 必须包含该 importer 及完整解析的直接/传递依赖，不得继续提交空的 `importers: {}`。
- 提交前执行 frozen install 验证。
- CI 和 Windows 一键入口均使用 frozen-lockfile 模式；禁止每次运行时静默重算依赖。
- 不修改根 lockfile 或 apps/desktop lockfile。
- 若当前指定版本不可解析、peer dependency 冲突或需要升级版本，记录官方资料和原因后在本隔离原型范围内解决，不得引入 alpha/beta/nightly。

### 3.3 取得真实 CI 证据

至少让当前最终代码对应的 Windows Workflow 完整运行一次。必须取得：
- run URL / run ID / head SHA；
- Job 和步骤状态；
- Install、Typecheck、Lint、Unit、Build、Playwright 的真实结果；
- 产物 artifact URL/ID（如成功上传）；
- 失败时的实际日志。

仅有 Workflow 文件、触发记录或绿色的任务创建步骤不算通过。每次最终代码变动后应确认最终 HEAD 对应的 run，不可拿旧 commit 的成功记录冒充。

## 四、P1：实现三路线共同最低交互

三路线必须使用同一 CanvasDocument、同一固定 seed/Fixture、同样素材和相同测试场景。必须保证以下共同能力在 A/B/C 均可操作，而不是仅由共享工具栏代替引擎本身缺失的能力：

1. 显示 Text、Image、Reference、ModelTask、Output、Group 六类节点。
2. 节点可自由摆放、移动；至少有一致的节点尺寸调整入口或一致的明确范围说明。
3. 视口支持实际画布区域中的平移、缩放和适配视图，不得仅靠旁边面板的方向按钮作为该路线已实现画布手势的证据。
4. 单选、多选和框选；重叠节点可选择目标节点。
5. Text 可编辑；Image / Reference 必须显示相同的真实仓库 SVG 图片纹理/素材，不可在 PixiJS 路线用纯色矩形冒充图片预览。
6. Group 作为可见空间容器存在；其内部节点可以自由组织，Group 不自动成为工作流步骤。
7. 通过端口建立 Text/Image/Reference -> ModelTask -> Output 关系；支持选中、删除/断开；拒绝错误类型、重复连接、自连接和形成循环的连接。
8. 无连接节点仍能独立存在。连接关系不得触发任何真实或自动工作流执行。
9. Mock Task 提供可控本地状态推进，至少覆盖 idle、queued、running、succeeded、failed、cancelled。
10. 新建、删除、拖动、连接等最低命令支持一致的 Undo/Redo；一次完整拖动应作为一个语义操作撤销，不应每个 pointermove 都生成一个历史项。
11. 导出并重新加载同一领域快照；验证保存的节点、边和视口数据一致。localStorage 若声称可恢复，必须实际从已保存快照 rehydrate，而不是仅重复生成同一 seed。
12. 键盘可见焦点、常用删除/撤销快捷键及必要的可操作替代入口。

特别整改：
- A / React Flow：不得过滤掉 Group；修复 `onNodesChange` 中 remove 仅调用 onSelect、未更新领域数据的问题；确保拖动/多选/删除/端口连接写回共享领域模型；一次拖动的 Undo 需要合并。
- B / PixiJS：完成真实图片纹理、画布手势、多选/框选、边/端口创建与删除、文本编辑的等效入口和 Mock Task 操作；不得用面板按钮冒充完整视口手势；避免每个 pointermove 都重建整棵 Pixi 场景。
- C / DOM + PixiJS：实现节点拖动、多选/框选、画布手势、端口连接与删除；补齐 Group；确保 DOM/Pixi 坐标、缩放、层级和事件协调。当前 NodeCard 在 React Flow Provider 外使用 React Flow Handle，必须消除该上下文依赖风险：将通用 NodeCard 与 React Flow Handle 视觉/交互分离，C 使用自己的 DOM 端口实现，不得在无 Provider 环境渲染 React Flow Handle。

## 五、P2：修复 Fixture、自动化与性能采样可信度

1. Fixture 的节点类型配额必须可复现、可准确报告。100/500/1000 档应记录六种类型精确数量、边数量、资产分布及 seed；不可将不完整尾组描述为均衡分布。
2. `media-dense` 必须确实提高图片/参考素材节点的密度，不能与普通场景基本相同。
3. 对 A/B/C 用同一套 Playwright 场景操作，而不是只检查页面有一个 canvas/react-flow 元素。至少验证：新增、移动、平移/缩放、单/多选、框选、文本编辑、图片加载、Group、连线/删除/非法连接、Undo/Redo、Mock Task、导出和恢复。
4. 修复性能采样：不能每个 requestAnimationFrame 都 setState 导致 App 每帧重新渲染并污染被测结果。采样数据应以 ref/独立 observer 收集，低频刷新 UI；明确区分帧间隔、交互注入到下一绘制的测量和真实物理输入延迟。
5. 以自动化脚本运行 100/500/1000 节点的三路线相同场景。尽量对关键操作进行重复采样并输出 JSON 原始结果、P50/P95、样本数、Fixture Hash、浏览器/Runner 信息。不能测量的 CPU/GPU/显存等明确 NOT AVAILABLE，不得估算。
6. Playwright E2E 至少证明真实节点操作成功，不可只测“页面加载”和“重载在 15 秒以内”。
7. Windows 一键入口应在依赖安装、浏览器安装、typecheck、lint、单测、build 或 E2E 任一阶段失败时，都生成可复制反馈（含失败阶段、exit code、环境信息）；入口不能只在走到最后脚本后才生成反馈。不得扫描磁盘、杀死无关进程或自动安装系统工具链。

## 六、执行步骤

1. 读取 AGENTS.md、原 UI-04-TECH 任务书、本补全任务书和现有源码。
2. 当前分支已由负责人发布本任务书授权提交，预期起始 HEAD 为 `7b33d63f7c7599bc5fe059f68207307562ad1253`；它的父提交是本任务代码审查基线 `f7534eb31cd897bbbf5fdae6976c9c0bc7a0dbd4`。从预期起始 HEAD 开始实施，不得 reset、force-push 或丢弃本任务书提交。若当前 HEAD 既不是该预期起始 HEAD，也不是其明确可解释的后续提交，先停止并报告，不得覆盖他人提交。
3. 先修复 CI bootstrap 与 lockfile，触发 Windows Workflow，直到能实际进入依赖安装和验证步骤；记录每个失败根因。
4. 补齐 A/B/C 共同交互，保持领域模型中立，避免把一个引擎的内部对象变成唯一存储格式。
5. 补齐 fixture、交互 E2E、性能采样、localStorage 恢复和 Windows 一键反馈。
6. 在云端/Windows Runner 执行完整验证；检查日志与 artifacts。
7. 更新主报告和 Handoff：区分已实现/部分实现/未实现，列出最终 HEAD 对应的真实证据；不得把 R1 实机结论写成 Runner 结论。
8. 检查完整 diff，只提交本任务允许路径。
9. 完成后停止，提交一次性完整执行反馈。

## 七、验收门槛

以下全部满足才能申请 UI-04-TECH 技术验收 PASS：

- [ ] pnpm-lock.yaml 是完整真实锁文件，frozen install 通过。
- [ ] Windows GitHub Actions 最终 HEAD 对应的 run 完整成功，且 artifact 可读。
- [ ] Typecheck、Lint、Vitest、Build、Playwright 均有实际成功证据。
- [ ] A/B/C 六种节点可呈现，最低自由画布交互真实可用。
- [ ] A/B/C 都能完成同一套端口关系创建、校验、删除/断开。
- [ ] A/B/C 都能完成实际视口手势、节点拖动、单/多选和框选。
- [ ] A/B/C 图片素材真实显示，Group 可见且不强制工作流化。
- [ ] A/B/C Undo/Redo 的语义操作边界一致，拖动可一次撤销。
- [ ] 自动保存/恢复与导入导出有实际测试证据。
- [ ] 性能采样不以每帧 React setState 自我污染；有可复现数据或清楚标记无法采集项。
- [ ] 100/500/1000 三档都有测试记录；没有结果的路线/档位必须明确 NOT RUN，不得申请 PASS。
- [ ] Windows 一键入口在失败情况下也能生成一次性反馈文件。
- [ ] 正式 apps/desktop、根依赖、main、UI-01/UI-02/UI-03、WP-01/UI-00 完全未改。
- [ ] 没有真实 API、Provider、MCP、密钥或费用。
- [ ] 最终差异严格限于本任务授权路径，Handoff/报告与最终 HEAD 一致。

若因 PixiJS 或混合路线无法在合理范围达到共同能力，必须如实申请 BLOCKED/部分完成，并给出原始原因和代价；不得降低功能要求后称为公平比较。负责人届时可以裁决是否缩小候选范围，但执行 AI 不得自行决定。

## 八、最终反馈格式

请一次性输出、完整可复制：

```text
[UI-04-TECH-R1 执行反馈]
状态：
仓库：sdssdfegg/JY-OS
基线 Commit：f7534eb31cd897bbbf5fdae6976c9c0bc7a0dbd4
目标分支：spike/ui-04-tech-canvas-engine-validation
最终 HEAD：
所有提交 Commit：
主报告路径：
Handoff 路径：
pnpm lockfile：
Windows Workflow Run URL / ID / HEAD SHA：
Workflow Job / Steps：
Artifact URL / ID：
Typecheck：
Lint：
Vitest：
Build：
Playwright：
A/B/C 共同交互矩阵：
Fixture 类型配额与 Hash：
100/500/1000 性能证据：
localStorage 恢复证据：
Windows 一键反馈入口：
实际修改文件：
Git diff 范围核对：
未完成 / NOT RUN / NOT AVAILABLE：
禁止事项自检：
已知风险：
停止声明：
[反馈结束]
```

## 九、停止声明

本任务完成后立即停止。不得创建正式 Canvas 功能，不得把任何引擎接入 apps/desktop，不得合并 main，不得进入 UI-04-DOMAIN 或其他下一工作包。等待 ChatGPT 项目负责人独立审查后另行授权。
