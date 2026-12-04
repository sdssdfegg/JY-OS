# UI-04-DESKTOP-EXPERIENCE-01 — Canvas 技术体验接入正式桌面工作台

- 状态：**完成，待负责人审查及用户真机体验**
- 仓库：`sdssdfegg/JY-OS`
- 基线分支/提交：`spike/ui-04-tech-canvas-engine-validation` @ `8183dad`（UI-04-TECH-R2 最终提交）
- 本任务分支：`feat/ui-04-desktop-experience-01`（基于上述基线新建，未合并 main）
- 日期：2026-12-04
- 本任务只在正式工作台增加一个体验入口，把**已有** Canvas 原型接进来；不是正式 Canvas 开发，不选择或冻结任何引擎路线。

---

## 1. 变更文件清单与原因

| 文件 | 修改原因 |
|---|---|
| `prototypes/canvas-engine-spike/vite.experience.config.ts`（新增） | 原型的**额外**独立构建配置：相对 base、IIFE 单文件、产物输出到 `apps/desktop/canvas-experience/`、注入生产 meta CSP、script 加 defer。不改原型原有 `vite.config.ts`。 |
| `prototypes/canvas-engine-spike/package.json` | 增加 `build:experience` 脚本（独立构建入口），不动 `dev`/`build`/`test`/`verify`。 |
| `apps/desktop/.gitignore`（新增） | 忽略启动时生成的 Canvas 体验产物目录（与 `.vite/`、`out-ui01/` 同策略）。 |
| `apps/desktop/scripts/dev-launch.mjs` | 启动器在启动 Electron **前**调用原型的 `build:experience`，确保入口加载最新本地产物；失败时明确报错。根 `启动 JY-OS.bat` 未改。 |
| `apps/desktop/src/shared/contracts.ts` | 新增一个固定 IPC channel 与 `openCanvasExperience` 类型，不提供通用 invoke。 |
| `apps/desktop/src/preload/preload.ts` | 通过 contextBridge 暴露上述固定方法；不暴露 ipcRenderer/Node。 |
| `apps/desktop/src/main/main.ts` | 新增独立安全 `BrowserWindow` 加载 Canvas 产物；严格产物目录 URL 白名单；新窗口默认拒绝；复用 sender 校验。保持原有 CSP/导航安全基线。 |
| `apps/desktop/src/renderer/types/navigation.ts` | `PageKey` 增加 `canvas-experience`。 |
| `apps/desktop/src/renderer/state/moduleRegistry.ts` | 新增独立模块 `canvas-experience`（中文名「Canvas 技术体验」，创作工具组，非规划中）。**未改**原 `canvas`（AI 画布）的 planned 状态。 |
| `apps/desktop/src/renderer/pages/CanvasExperiencePage.tsx`（新增） | 启动页：明确标注「技术体验原型」+ 打开按钮 + 状态反馈；不是占位页。 |
| `apps/desktop/src/renderer/pages/registry.ts` | 注册新页面。 |
| `apps/desktop/src/renderer/main.tsx` | 扩展 `window.jyosDesktop` 类型声明（新增方法）。 |
| `apps/desktop/evidence/ui04-desktop-experience-verify.mjs`（新增） | 本任务专属 CDP 真机验证脚本（真实 Electron 窗口）。 |
| `apps/desktop/evidence/ui04-desktop-experience-verify.jsonl`（新增） | 真机验证结果日志。 |
| `apps/desktop/evidence/ui04-workbench-entry.png`、`ui04-canvas-window.png`（新增） | 工作台入口与 Canvas 窗口截图证据。 |
| 本报告（新增） | 交付说明。 |

未改：根 `启动 JY-OS.bat`、`apps/desktop/forge.config.ts`、根依赖治理、其他原型/模块、UI-01/02/03 已完成范围、项目冻结基线。

## 2. 原型构建及桌面加载方案

1. **独立构建**：原型新增 `vite.experience.config.ts`，复用原 `src/`，输出 `apps/desktop/canvas-experience/index.html` + `assets/`（相对路径、IIFE 无 import/export、含本地 SVG 素材）。`<script defer>` 保证在 `#root` 挂载后执行；meta CSP 适配 file://（header CSP 对 file:// 不生效）。
2. **启动器构建**：双击 `启动 JY-OS.bat` → `dev-launch.mjs` → 调用原型 `pnpm build:experience` → 生成产物 → `electron-forge start`。用户无需命令行，无需第二个 Vite 服务。
3. **桌面加载**：点击「Canvas 技术体验」→ 打开**独立 BrowserWindow** → `loadFile(canvas-experience/index.html)`。Canvas 为纯本地静态页面，不访问网络、不调用模型 API、不产生费用。
4. **隔离**：Canvas 窗口不注入 preload（无 Electron/IPC 能力），不共享工作台导航状态；关闭后主窗口不受影响。
5. **模式区分**：原型自身 `pnpm dev`（127.0.0.1:4173）+ `pnpm test:e2e` 完全保留；体验产物是额外独立构建，位于 `apps/desktop/canvas-experience/`（启动时生成，不提交）。

## 3. Windows 本机验证证据

验证脚本：`apps/desktop/evidence/ui04-desktop-experience-verify.mjs`（真实 Electron + CDP，非静态检查）。
结果日志：`apps/desktop/evidence/ui04-desktop-experience-verify.jsonl`。
截图：`ui04-workbench-entry.png`（工作台入口与启动页）、`ui04-canvas-window.png`（Canvas 窗口）。

结果：**14/14 PASS**。逐项：

| 项 | 结果 |
|---|---|
| 工作台窗口加载 | PASS（`http://127.0.0.1:5188/`） |
| Shell 挂载 | PASS |
| 左侧导航存在「Canvas 技术体验」入口 | PASS（`nav-canvas-experience`） |
| 入口中文名 | PASS（Canvas 技术体验） |
| 点击进入启动页而非占位页 | PASS（无 `placeholder-page`） |
| 页面标注「技术体验原型」 | PASS |
| 打开独立 Canvas 窗口 | PASS（`file:///.../canvas-experience/index.html`，独立 target） |
| Canvas 原型实际渲染 | PASS（100 节点、16 连线） |
| 切换 XYFlow | PASS（`data-engine=xyflow`） |
| 切换 PixiJS | PASS（`data-engine=pixi`） |
| 切换 Hybrid（DOM+PixiJS） | PASS（`data-engine=hybrid`） |
| 切换场景 `free` | PASS（连线数从 16 变 0，scene 生效） |
| 关闭 Canvas 窗口后工作台完好 | PASS |
| 重新进入入口 | PASS |

## 4. 启动器双击路径验证

直接运行 `apps/desktop/scripts/dev-launch.mjs`（BAT 的核心调用）：日志显示「正在构建 Canvas 技术体验产物（隔离原型独立构建）…」→ Vite 构建成功 → `canvas-experience/index.html` 生成 → 交由 Electron Forge 启动。因 Electron GUI 持续运行，测试以 timeout 终止（EXIT 124），属预期，不是失败。

## 5. 原型独立启动与测试未破坏

在 `prototypes/canvas-engine-spike` 执行：typecheck PASS、lint PASS（0 warning/error）、vitest PASS（7 tests）、独立 `pnpm build` PASS。原型原 `dev`/`test`/`build`/`verify` 入口均未改。

## 6. Electron 安全配置检查

- 主窗口与 Canvas 窗口均 `contextIsolation: true`、`sandbox: true`、`nodeIntegration: false`、`webSecurity: true`。
- Canvas 窗口**无 preload**，不注入任何 Electron API；无法通过它访问 IPC/Node。
- IPC 仅两个固定 channel（`jyos:ping`、`jyos:open-canvas-experience`），无通用 invoke；两者都经过 `isTrustedSender`（只信任主窗口主 frame）。
- Canvas 导航白名单 `isCanvasArtifactUrl()` 只接受产物目录内的 file://：实测产物路径 `true`、同级其他文件 `false`；运行时无 `CANVAS_NAVIGATION_BLOCKED` 误报。
- 两个窗口 `setWindowOpenHandler` 均 deny 新窗口。
- 生产 meta CSP 与原有 dev/prod header CSP 保持；未为接入关闭任何安全限制。

## 7. 已知问题 / 未验证事项

1. **正式安装包未验证**：本任务只完成 Windows 本地开发启动验证。打包模式（electron-forge make / asar 内产物）尚未实际打包运行，标记为**未验证**，不声称已验证。
2. **桌面 typecheck 既有错误**：`moduleRegistry.ts` 的 `findGroupLabel` 在 TypeScript 7 下报 `TS2339`（`groupId` 属性收窄）。已用基线文件对照确认该错误在 R2 基线即存在，本任务未引入新错误，也未修改该既有代码（避免改动 UI-01/02/03 已完成范围）。
3. **Canvas 原型本身行为**：三路线/场景/节点等能力沿用 R2 已验证实现；本次桌面验证覆盖三引擎切换与一个场景切换，不重复 R2 的 1080 采样。
4. **engine-help 文案**：Canvas 窗口底部帮助文字为原型原有内容，未改。
5. 构建脚本输出中 Vite 提示单 chunk > 500kB 及 React `"use no memo"` 指令警告，均为既有原型的构建提示，不影响加载（运行时验证通过）。

## 8. 完成标准与停止点

**UI-04-DESKTOP-EXPERIENCE-01：完成，待负责人审查及用户真机体验。**

到此停止：不进入正式 Canvas 开发、不进行引擎冻结、不接入真实 AI 服务、不合并 main、不修改无关页面规划中状态。由用户从 Windows 启动器进入工作台实际体验后集中反馈，再由 ChatGPT 负责人统一制定下一步方案。
