# UI-04-REUSE-CONNECTION-FIX — React Flow 原生节点连线交互修复报告

- 状态：**完成，等待负责人真机复测与架构审查**
- 仓库：`sdssdfegg/JY-OS`
- 任务性质：定向交互修复 + 真实鼠标回归验证

## 0. 基线核实（开始前已重新 fetch）

| 项 | 核实结果 |
|---|---|
| 目标分支 | `spike/ui-04-tech-canvas-engine-validation`，远端 HEAD `8183dad09ad48c4beb49b8ef8c0113e678393e66`（与任务给定一致） |
| 桌面集成分支 | `feat/ui-04-desktop-experience-01`，远端 HEAD `3b4e2d20b229ac0ca997844b11f6708e03301307`（与任务给定一致） |
| main | `44127a3ae7f25307af3844c178a6c0063eb3f68a`，未动 |
| 两分支原型源码 | 修复前核心源码完全一致（feat 仅多 `build:experience` 配置） |

## 1. 修改文件清单与原因

| 文件 | 修改原因 |
|---|---|
| `prototypes/canvas-engine-spike/src/engines/XyflowNode.tsx` | **核心修复**：给 `NodeCard` 传 `showDomPorts={false}`，禁用 XYFlow 路线与应用层 Handle 重叠的 `.dom-port` 点击式按钮；保留 React Flow 原生 `<Handle>`、`onConnect`、`store.connect` 校验链路。Pixi/Hybrid 路线仍用点击式端口，不受影响。 |
| `prototypes/canvas-engine-spike/e2e/canvas.spec.ts` | 原通用交互测试的连线步骤改为按引擎分发：XYFlow 用真实 Handle 拖拽（`dragHandleConnect`），其他路线保持点击式；覆盖原有有效/无效连接断言。 |
| `prototypes/canvas-engine-spike/e2e/canvas-connection.spec.ts`（新增） | 6 项真实鼠标轨迹（mousedown→mousemove steps→mouseup）专项回归：成功连线且节点不移动、普通节点拖动、无效连接拒绝、边选中删除、撤销重做、重复连接拒绝。 |
| `apps/desktop/evidence/ui04-reuse-connection-desktop-verify.mjs`（新增） | 桌面 Electron 真机验证脚本（CDP `Input.dispatchMouseEvent` 真实拖拽）。 |
| `apps/desktop/evidence/ui04-reuse-connection-desktop-verify.jsonl`（新增） | 桌面真机验证结果日志（6/6 PASS）。 |
| `apps/desktop/evidence/ui04-reuse-connection-desktop.png`（新增） | 桌面窗口连线成功截图证据。 |
| 本报告（新增） | 交付说明。 |

未改：React Flow 引擎、`model.ts`/`store.ts` 数据结构与连接校验、CSS、视觉样式、其他引擎、桌面主进程/安全配置、根依赖、main。

## 2. 连线冲突修复说明

**根因回顾**（来自 UI-04-REUSE-GAP-AUDIT）：XYFlow 路线每个端口位置叠了两套圆点——React Flow `<Handle>` 与 R2 应用层 `.dom-port` 按钮（13px、z-index:5、覆盖 Handle）。`.dom-port` 只有 `pointerdown` 拦截、无 `nodrag`，`mousedown` 冒泡到节点触发 XYDrag → 节点跟随鼠标移动，`click` 被打断 → 连线不生成；Handle 被覆盖，原生拖拽也不启动。原子 `.click()` 测试绕过拖拽，掩盖了问题。

**本次修复**：采用实施决定「统一 React Flow 原生 Handle 拖拽连线」——在 `XyflowNode.tsx` 给 `NodeCard` 传 `showDomPorts={false}`，XYFlow 节点不再渲染 `.dom-port` 按钮，只保留原生 Handle。这样：
- 端口交互只有 Handle 一条路径，d3-drag 的 Handle 过滤器原生保证拖 Handle 不拖节点；
- `onConnect → store.connect → connectNodes`（类型不兼容/重复/循环校验）完全保留，未绕过任何业务规则；
- 普通节点区域仍可拖动（Handle 只在边缘 6px）。

## 3. 真实鼠标轨迹测试结果

`pnpm exec playwright test e2e/canvas-connection.spec.ts`：**6/6 PASS**（17.3s）

| # | 测试 | 结果 |
|---|---|---|
| 1+2 | 从输出 Handle 拖到输入 Handle 生成可见连线，且源/目标节点坐标未变 | PASS |
| 3 | 普通节点区域拖动仍能移动节点（位移 > 20px） | PASS |
| 4 | 无效连接（image→output）被拒绝，提示"端口类型不兼容" | PASS |
| 5 | 已有连线可点选并通过关系列表删除 | PASS |
| 6 | 连线后撤销/重做恢复正确的边数 | PASS |
| 7 | 重复连接被 `connectNodes` 拒绝，提示"重复连接" | PASS |

> 说明：循环连接校验（`createsCycle`）由领域层实现；在现有端口类型系统下，两个 modelTask 之间 output(`task-result`)→input(`content`) 类型不兼容，无法经真实 UI 构造合法环路，故该项作为防御性代码保留、未做真实 UI 用例。

## 4. 原有回归测试结果

`pnpm exec playwright test e2e/canvas.spec.ts`：**38/38 PASS**（38.2 分钟）
- 36 性能组合（3 引擎 × 4 场景 × 3 档位 × 30 采样）全 PASS；
- 2 项交互测试（A/B/C 核心编辑与关系交互、JSON 导入与快照恢复）全 PASS，含改造后的连线步骤。
- typecheck PASS、lint PASS（0 warning/error）。
- 说明：测试重写了 36 个性能样本 JSON（测试副产物），已还原到基线版本，未纳入本次提交。

## 5. Windows Electron 桌面真机验证结果

脚本：`evidence/ui04-reuse-connection-desktop-verify.mjs`（正式 Electron Forge 启动 + 独立 Canvas 窗口 + CDP 真实鼠标事件）
日志：`evidence/ui04-reuse-connection-desktop-verify.jsonl`
截图：`evidence/ui04-reuse-connection-desktop.png`

结果：**6/6 PASS**
| 项 | 结果 |
|---|---|
| 工作台加载 | PASS |
| 独立 Canvas 窗口打开（file:// 本地产物） | PASS |
| 通过 UI 新增 image + modelTask 节点 | PASS |
| 端口结构：XYFlow 节点 `.dom-port` 数量 = 0 | PASS |
| **真实鼠标拖拽 Handle：edges 0 → 1，生成可见连线** | **PASS** |
| 拖拽过程中源节点未移动 | PASS |

截图显示两个新节点间一条清晰蓝色连线，右侧观测面板连线数 = 1。这是桌面 Electron 窗口内的真实鼠标事件结果，不是浏览器测试替代。

## 6. Commit、分支与远端 HEAD

- **spike 分支**：`3c25f09e35c7aa6baa03dfc18241eb7e7aeba5f5`（`fix(ui-04-reuse-connection): XYFlow 统一原生 Handle 拖拽连线并补真实鼠标回归`），已推送 `origin/spike/ui-04-tech-canvas-engine-validation`。
- **feat 分支**：cherry-pick 同一修复，用于桌面验证；最终 HEAD 与远端见最终回复。
- main 未动，未合并 main。

## 7. 未验证事项（如实列出）

1. **负责人本人真机复测尚未进行**：本报告证据来自自动化 CDP 真实鼠标事件与 Electron 桌面窗口，不能替代负责人手动体验确认。
2. **正式安装包（asar 打包）未验证**：桌面验证走 `electron-forge start` 开发启动路径；打包后的连线交互未单独验证。
3. **空格键抓手移动**：任务明确暂不纳入本次修复，未验证。
4. **Handle 命中区域尺寸**：真人手指/触控板体验的舒适度未做用户研究；当前沿用 React Flow 默认 Handle 尺寸（约 6–8px）+ connectionRadius 吸附。
5. 循环连接的真实 UI 路径不可达（类型系统限制），仅领域层防御保留。

## 8. 停止声明

**UI-04-REUSE-CONNECTION-FIX：完成，等待负责人真机复测与架构审查。**

未重写引擎、未改数据结构、未做视觉改版、未开发 AI 节点/后端持久化/多人协作、未启动 UI-04-DOMAIN、未合并 main、未升级为正式产品。到此停止。
