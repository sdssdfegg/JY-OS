# UI-04-TECH Handoff

- 仓库：`sdssdfegg/JY-OS`
- 工作包：UI-04-TECH / UI-04-TECH-R1
- 状态：**完成待验收（Windows Hosted Runner 自动化 PASS；负责人 R1 实机验证待补）**
- 基线分支：`spike/ui-04-tech-canvas-engine-validation`
- 修复基线 Commit：`f7534eb31cd897bbbf5fdae6976c9c0bc7a0dbd4`
- 目标分支：`spike/ui-04-tech-canvas-engine-validation`
- 本次代码验证 HEAD：`e9d175d78a9b9a96b5b744e2e94b512e62b5f4c0`
- 日期：2026-11-30

## 1. 最终 Windows 验证证据

- Workflow Run： [46433014452](https://github.com/sdssdfegg/JY-OS/actions/runs/46433014452)
- Run HEAD：`e9d175d78a9b9a96b5b744e2e94b512e62b5f4c0`（与本次代码验证 HEAD 一致）
- Workflow Conclusion：`success`
- Artifact： [ui04-tech-r1-windows-evidence / ID 15387420958](https://github.com/sdssdfegg/JY-OS/actions/runs/46433014452/artifacts/15387420958)
- Artifact 内含：Windows Runner 反馈、BAT 执行反馈、JSON、日志、性能原始 JSON、Playwright 报告、失败反馈自测文件和锁文件。

全部步骤通过：固定 pnpm、Node setup、frozen lockfile install、Playwright Chromium、Typecheck、Lint、Vitest、Vite Build、主 Playwright、中文 BAT 一键入口、失败反馈自测、最终 summary、Artifact 上传。

## 2. 运行环境与锁文件

- Windows：`10.0.26100`，x64；PowerShell `7.6.10`。
- Node：`v22.16.0`；pnpm：`12.23.0`；浏览器：HeadlessChrome `159.0.8154.6`。
- `pnpm-lock.yaml`：57,342 bytes。
- SHA256：`E9D958E610839F2C65CF973CC4A86CC0A19AC3F8985D8E67A451F7CC4040AAC3`。
- BAT 重复验证的 JSON：Typecheck / Lint / Unit / Build / E2E 全 PASS，exit code 0，`runnerError=null`。
- Windows 一键反馈：checkout/setup/install/browser/test/self-test 全 success，最终结论 PASS。

## 3. A/B/C 交互验收

三路线已通过同一套 Playwright 共同交互用例：视口平移/滚轮缩放/适配，普通单击与 Shift 多选、框选，Text 编辑，节点拖动、尺寸调整及 Undo/Redo，真实端口连接和无效连接拦截，边选中/删除/撤销，Mock Task 本地状态推进，Group，键盘焦点/选择、Delete/Ctrl+Z/Ctrl+Y，JSON 导出，以及 reload 后完整 localStorage 快照恢复。

Pixi 的非 DOM 场景使用可见节点键盘选择器。共同交互用例的单项时限为 420 秒，保留原有全部断言。

领域 Unit：1 个测试文件、7 项测试，覆盖 seed/精确类型配额、free 场景无边、media-dense 密度、端口不兼容、重复、自连接、循环以及 Mock Task 六态。

## 4. 性能证据和风险

本次 Hosted Windows / HeadlessChrome 的 mixed 100/500/1000 节点数据见主报告和 Artifact `artifacts/ui04-tech-performance.json`。Frame P50：XYFlow 16.7/16.8/17.0ms；Pixi 73.5/90.2/111.4ms；Hybrid 20.7/20.9/22.2ms。Frame P95：XYFlow 19.5/26.7/40.6ms；Pixi 83.9/110.5/140.5ms；Hybrid 26.9/42.6/67.5ms。

Pixi 的长帧比例接近全部样本，属于明显风险；Hybrid 在 1000 节点下也有长帧上升。该 Hosted Runner 结果不能代表物理 GPU/R1 设备，也不能单次决定淘汰任何路线。

限制：每桶 44–115 帧样本，交互下一帧只有 2–4 次，低于关键操作建议 30 次重复采样。GPU/VRAM、OS 进程 CPU/内存和物理 input-to-display 均 `NOT AVAILABLE`。R1 参考机实测 `NOT RUN`；3000 节点可选档 `NOT RUN`。

## 5. 原型路径与启动

- 原型：`prototypes/canvas-engine-spike/`
- Windows 双击入口：`prototypes/canvas-engine-spike/运行画布技术验证.bat`
- 手动环境要求、测试命令、数据分布及许可证：见 `prototypes/canvas-engine-spike/README.md`。
- 主验证报告：`docs/architecture/stage1/research/UI-04-TECH-Canvas-Engine-Validation-Report.md`

## 6. 修改范围与边界

代码和 Workflow 只位于隔离画布原型及指定 Workflow；报告/Handoff 只位于任务授权文档路径。最终分支完整差异必须以本次文档提交完成后再次 Compare 的结果为准，要求所有路径均落在 R1 任务授权白名单。

未修改 `apps/desktop/**`、仓库根依赖/workspace/lockfile、AGENTS.md、README.md、main、UI-01/02/03 已验收实现、WP-01/UI-00 冻结原型。没有真实 Provider/API/MCP/密钥/付费请求；没有创建正式 CanvasPage、Store、数据库、IPC 或 Provider。

## 7. 待验收事项

1. 负责人需在自己的 R1 参考机通过中文双击入口完成一次集中实机体验，特别观察 100/500/1000 节点操作和 Pixi/Hybrid 的 GPU 表现。
2. 如需做架构定案，应在稳定设备上对关键交互补足更充分的重复采样；保留原始数据。
3. 项目负责人独立评审 A/B/C 功能与性能差异后，决定是否保留/淘汰候选路线。

## 8. 停止声明

本工作包只完成隔离技术验证与证据交付。到此停止，不进入 UI-04-DOMAIN 或正式 Canvas，不接入 `apps/desktop`，不创建 ADR，不合并 main，不授权其他工作包。等待 ChatGPT 项目负责人独立审查与书面放行。
