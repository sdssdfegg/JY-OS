# UI-04-TECH Canvas Engine 技术验证报告

- 日期：2026-11-30
- 工作包：UI-04-TECH / UI-04-TECH-R1
- 目标分支：`spike/ui-04-tech-canvas-engine-validation`
- 修复基线：`f7534eb31cd897bbbf5fdae6976c9c0bc7a0dbd4`
- 本次验证最终 HEAD：`e9d175d78a9b9a96b5b744e2e94b512e62b5f4c0`
- Windows Workflow： [Run 46433014452](https://github.com/sdssdfegg/JY-OS/actions/runs/46433014452)
- Artifact： [ui04-tech-r1-windows-evidence / ID 15387420958](https://github.com/sdssdfegg/JY-OS/actions/runs/46433014452/artifacts/15387420958)
- 状态：**完成待验收（Windows Hosted Runner 自动化 PASS；负责人 R1 实机性能证据仍待补）**
- 性质：隔离技术验证原型，不是正式产品实现，不冻结最终技术路线。

## 1. 负责人已确认的产品交互方向

本原型遵循“自由创作是基础，节点关系是可选增强”。Text、Image、Reference、ModelTask、Output、Group 节点可在同一画布中独立存在和自由组织；用户需要时才通过端口和连线表达输入/任务结果关系。Group 是空间容器，不是流程步骤。连线不触发工作流，不访问 Provider，也不产生费用。

## 2. 三路线实现与共同交互验收

三路线均使用同一份 `CanvasDocument`、`CanvasNode`、`CanvasEdge`、`Port`、`CanvasViewport`、`SelectionState`、共享 Store、Fixture 和资产 ID。React Flow Node、Pixi DisplayObject 与 DOM 元素都不是持久化格式。

| 验收能力 | A：@xyflow/react | B：PixiJS | C：DOM + PixiJS |
|---|---|---|---|
| 六类节点与同一领域 Fixture | PASS | PASS | PASS |
| 自由节点、Group 空间容器 | PASS | PASS | PASS |
| 实际画布平移、滚轮缩放、适配视图 | PASS | PASS | PASS |
| 单选、多选、框选、取消选择 | PASS | PASS | PASS |
| 普通单击收敛选择、Shift 加选 | PASS | PASS | PASS |
| 节点拖动、尺寸调整 | PASS | PASS | PASS |
| 一次拖动合并为一个 Undo 操作 | PASS | PASS | PASS |
| Text 编辑 | PASS | PASS | PASS |
| Image / Reference 素材呈现 | PASS | PASS（真实 Pixi SVG 纹理） | PASS |
| 端口连接与边选择/删除 | PASS | PASS | PASS |
| 不兼容端口拒绝 | PASS | PASS | PASS |
| Mock Task 本地状态推进 | PASS | PASS | PASS |
| DOM 焦点或可操作键盘替代入口 | PASS | PASS（可见节点键盘选择器） | PASS |
| Delete、Ctrl+Z、Ctrl+Y | PASS | PASS | PASS |
| JSON 导出与 localStorage 实际恢复 | PASS | PASS | PASS |

**证据范围：** Windows Playwright 的共同交互用例按 A/B/C 逐条路线执行，全部通过。覆盖视口平移/缩放/适配、文本新建与编辑、节点拖动、尺寸调整、拖动与尺寸调整撤销/重做、框选、多选、端口关系创建、无效连接拦截、边删除与撤销、Mock Task 状态变化、Group、键盘焦点/选择、删除/撤销/重做、JSON 下载以及浏览器 reload 后对完整领域快照进行一致性比对。Pixi 的键盘路径使用可见节点选择器，其余两路线使用 DOM 焦点入口。

共享领域单测为 1 个测试文件、7 项断言组，覆盖固定 seed 与精确配额、free 场景无边、media-dense 图片/参考占比、端口类型、重复连接、自连接、循环连接以及 Mock Task 六态推进。

## 3. 固定 Fixture 与素材

- Seed：`20261130`；强制节点规模：100 / 500 / 1000；可选 3000 未运行。
- mixed 场景类型配额：

| 节点类型 | 100 | 500 | 1000 |
|---|---:|---:|---:|
| Group | 8 | 40 | 80 |
| Text | 18 | 90 | 180 |
| Image | 20 | 100 | 200 |
| Reference | 16 | 80 | 160 |
| ModelTask | 19 | 95 | 190 |
| Output | 19 | 95 | 190 |
| **合计** | **100** | **500** | **1000** |

对应边数量为 16 / 80 / 160。Fixture Hash 分别为 `ca982c94`、`d2e3e4d9`、`095a787a`。media-dense 场景另外将 Image + Reference 比例提升到 60%；mixed 为 36%。仓库内四张合成 SVG 用作统一素材；Pixi 读取为真实纹理，不以纯色占位图替代。

## 4. 依赖、许可证与锁文件

原型独立管理 `package.json` 与 `pnpm-lock.yaml`，不属于根 workspace，不修改 `apps/desktop`。当前固定工具链及候选依赖见原型 README：Node.js 22.16.0、pnpm 12.23.0、React 19.3.1、@xyflow/react 13.0.3、pixi.js 8.23.0、Vite 8.3.8、TypeScript 7.0.2、Vitest 5.1.2、Playwright 1.65.1、oxlint 1.95.0。许可证快照为 MIT / Apache-2.0，逐项见 README；此快照只服务本次原型，不是正式产品依赖决策。

本次 frozen-lockfile install 实际通过。锁文件：57,342 bytes；SHA256：`E9D958E610839F2C65CF973CC4A86CC0A19AC3F8985D8E67A451F7CC4040AAC3`。

## 5. Windows 自动化验证结果

最终 Windows Hosted Runner 环境：Windows `10.0.26100`、x64、PowerShell `7.6.10`、Node `v22.16.0`、pnpm `12.23.0`、HeadlessChrome `159.0.8154.6`。最终 Run 的 HEAD 与本报告代码 HEAD 一致。

| 验证步骤 | 最终结果 |
|---|---|
| Checkout / pinned pnpm / Node setup | PASS |
| Frozen lockfile install | PASS |
| Playwright Chromium 安装 | PASS |
| Typecheck | PASS |
| Lint | PASS（0 warning / 0 error） |
| Vitest | PASS（7 tests） |
| Vite production build | PASS |
| Playwright 性能与共同交互 | PASS（2 tests；三路线共同交互测试覆盖 A/B/C） |
| 中文 BAT 一键验证入口（重复完整检查） | PASS |
| 失败反馈路径自测 | PASS（预期退出码 42、反馈文件和环境字段均核验） |
| 汇总与 Artifact 上传 | PASS |

BAT 重复验证的 `ui04-tech-run.json` 记录 Typecheck、Lint、Unit、Build、E2E 全部 exit code 0，`runnerError=null`。一键反馈文件记录全部 checkout/setup/install/browser/test/self-test 步骤成功、最终结论 PASS。反馈文件、JSON、日志和 Playwright HTML 报告位于本次 Artifact。

## 6. Windows Hosted Runner 性能样本

以下数字来自本次最终 HEAD 的 `artifacts/ui04-tech-performance.json`，环境为 GitHub Actions Windows Hosted Runner + HeadlessChrome 159；场景为 mixed，seed 与 Fixture Hash 相同。Frame P50/P95 是浏览器帧间隔样本，不是物理输入到显示器发光延迟。

| 路线 | 节点数 | Frame 样本数 | Frame P50 | Frame P95 | >33.3ms 长帧 | 交互下一帧样本 | 切换到 Ready* |
|---|---:|---:|---:|---:|---:|---:|---:|
| XYFlow | 100 | 82 | 16.7ms | 19.5ms | 2/82 | 4 | 92ms |
| XYFlow | 500 | 86 | 16.8ms | 26.7ms | 4/86 | 2 | 511ms |
| XYFlow | 1000 | 104 | 17.0ms | 40.6ms | 10/104 | 2 | 931ms |
| PixiJS | 100 | 82 | 73.5ms | 83.9ms | 82/82 | 3 | 1,914ms |
| PixiJS | 500 | 47 | 90.2ms | 110.5ms | 46/47 | 2 | 2,711ms |
| PixiJS | 1000 | 44 | 111.4ms | 140.5ms | 43/44 | 2 | 3,143ms |
| Hybrid | 100 | 93 | 20.7ms | 26.9ms | 5/93 | 3 | 350ms |
| Hybrid | 500 | 86 | 20.9ms | 42.6ms | 12/86 | 2 | 838ms |
| Hybrid | 1000 | 115 | 22.2ms | 67.5ms | 20/115 | 2 | 1,151ms |

*“切换到 Ready”是测试中切换节点规模后等到渲染器/页面进入 ready 的耗时近似值，不等于冷启动时间或单一 API 延迟。

**性能观察：** 本轮 Hosted Runner 结果中，XYFlow 的帧间隔最低；Hybrid 居中，在 1000 节点下 P95 与长帧比例上升；纯 PixiJS 三档 Frame P50 为 73.5–111.4ms，长帧接近全部样本，且切换到 ready 耗时较高。这是明显的候选风险，需要特别审查 Pixi 的渲染/更新策略和目标机器 GPU 条件；但 Hosted Runner/headless GPU 环境无法代表负责人 R1 设备，不能据此单次冻结或淘汰引擎。

**统计限制：** 每个规模桶只有 44–115 个帧间隔样本（大约 1 秒级窗口），交互下一帧只有 2–4 个样本，不满足关键交互至少 30 次重复采样的高置信统计要求。数字适合发现风险和规划下一轮，不适合作为长期性能承诺。

GPU 利用率、GPU 显存、操作系统进程级 CPU/内存、物理输入到显示器发光延迟均为 `NOT AVAILABLE`。交互下一帧 rAF 只代表浏览器内注入事件到下一帧回调的近似响应，不能称为物理 input-to-paint。

## 7. 代码修复记录

- Pixi 普通 tap 收敛到单选，Shift 加选只在 pointerdown 处理，避免 pointerdown / pointertap 双重 toggle。
- Pixi Text 双击采用同一文本节点连续 tap 时间窗识别，不依赖不稳定的原生 `PointerEvent.detail`。
- 三路线全量交互测试获得独立 420 秒预算；保留全部原有断言。
- Hybrid 轻点在 pointerup 收敛为单选，真实拖动则继续移动完整所选组，Shift 点击仍加选。
- Hybrid 测试拖动起点按缩放后的实际 Header 盒体定位，避免低缩放时固定偏移落入 Textarea。
- Hybrid Mock Task 测试选择器收窄到 `.task-row button`，不再与尺寸按钮冲突。
- Mock Task、端口关系、Undo/Redo、快照恢复等行为仍由共享领域数据与 Store 驱动。

## 8. 键盘、焦点和复杂度观察

A / React Flow 与 C / Hybrid 的富文本、按钮和焦点主要由 DOM 承担；B / Pixi 场景图使用明确的可见节点键盘选择器，再将键盘操作映射回领域选择。三路线共同 Playwright 用例验证了焦点/选择、删除与撤销快捷键，但这不等于屏幕阅读器或辅助技术专项审计。C 有 DOM/Pixi 坐标与事件协调成本；B 需自行维护场景节点、文本编辑叠层和键盘替代入口；A 借助现成 React Flow 交互基础，但仍需确保领域模型是最终数据源。

## 9. 未运行 / 未采集 / 待验证

- 负责人 R1 参考机实测：`NOT RUN`。本次 BAT 和一键反馈运行于 GitHub Hosted Windows Runner，不代表用户自己的 R1 机器。
- 3000 节点档：可选探索，`NOT RUN`。
- 4 个场景的全部性能组合：未全部测量。性能表是 mixed 的 100/500/1000；另在测试中检查 media-dense 素材呈现，不把它说成完整性能矩阵。
- 关键交互 30 次重复采样：`NOT DONE`，交互样本仅 2–4 次/桶。
- GPU / VRAM / OS 进程级 CPU、内存：`NOT AVAILABLE`。
- 物理输入到显示器延迟：`NOT AVAILABLE`。
- 真实模型、Provider、MCP、数据库与正式 Electron IPC：本包禁止接入，未运行。

## 10. 候选路线建议（非最终裁决）

当前证据足以确认 A/B/C 已达到这轮定义的最低共同交互并完成 Windows 自动化闭环，但还不足以冻结生产引擎。Hosted Runner 性能样本显示 XYFlow 帧间隔表现最好，Hybrid 次之，PixiJS 纯画布性能风险突出；Hybrid 同样在 1000 节点下出现明显长帧，需优化与实机复测。建议项目负责人将 XYFlow 与 Hybrid 保留在下一轮实机/架构评审候选中，把纯 PixiJS 标为高性能风险候选，不在本报告中作正式淘汰或定案。

## 11. 安全与架构边界

本原型未连接真实 Provider、模型 API、中转站、MCP、用户密钥或远程生成服务，不产生费用；不使用 Electron，不建立正式 IPC、数据库或 Provider 通道；不 import 到 `apps/desktop`。测试素材为本目录合成 SVG。

## 12. 结论与停止声明

UI-04-TECH-R1 的隔离原型、共同交互修复、Windows 自动化和原始证据已达到“完成待验收”。负责人 R1 实机性能验证、更多重复样本和独立架构审查仍待完成。此报告不是正式 Canvas 上线验收，不冻结最终引擎，不构成 ADR，不授权接入 `apps/desktop`。

本工作包到此停止。等待 ChatGPT 项目负责人独立审查并书面授权下一工作包；不得自行进入 UI-04-DOMAIN、正式 Canvas 开发或合并 main。

---

## 附录 R2：Run #31 失败修复（UI-04-TECH-R2，2026-12-03）

本节记录 UI-04-TECH-R2 对 Run #31 两项 P0 失败的定向修复，**不替代**上文 R1 的验收结论。

- 修复 HEAD：`22b0dfd249ab47afcfe4cbdd64cbcbcce2621cb1`，分支 `spike/ui-04-tech-canvas-engine-validation`。
- P0-1 根因：性能采样用数组长度差分，而环形缓冲 shift 后长度不变 → `slice` 空。改用单调序号差分 + 事件驱动等待交互观测；36 组合 × 30 次 = 1080 条原始样本全部有效。
- P0-2 根因：`replace()` 异步持久化 + fixture reload 覆盖同 id 快照 + A/B/C 共享 page 状态泄漏。改为同步持久化、fixture reload 保留用户快照、每路线独立 browser context；恢复前后完整领域数据一致，corrupted snapshot 正确拒绝。
- 本机验证：typecheck/lint/vitest/build 全 PASS；Playwright 全量 38/38 PASS；独立核算脚本 36 组合 / 1080 样本 / 0 错误；JSON 恢复专项连续 5 次稳定 PASS。
- 云端 Actions **最终 Run #36**（https://github.com/sdssdfegg/JY-OS/actions/runs/47242610842 ，head `f32a91c`）：**conclusion `success`**（55.5 分钟），全部步骤 success，含云端 Windows Playwright 全量 38 测试、中文一键入口 CI 模式、失败反馈自测、汇总与证据上传。
- Workflow 缺陷修复：Run #33/#34 因 90 分钟预算 + 一键 BAT 重复完整 e2e 被取消；Run #35 超时提至 180 分钟后仍在重复 e2e 中失败。根因是完整套件运行两次，修正为一键 BAT `--skip-e2e` CI 模式 + 120 分钟预算（`a7d3d79`、`f32a91c`），**验收标准未降低**——step 12 仍独立完整跑云端 38 测试。
- 详细证据见 `UI-04-TECH-R2-Remediation-Report.md` 与 `docs/architecture/stage1/handovers/UI-04-TECH-R2-Handoff.md`。
