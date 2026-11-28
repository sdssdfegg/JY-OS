# APP-00 交付总文件（Handoff）

- 工作包：APP-00 正式 Electron 产品应用骨架
- 签发：项目负责人 ChatGPT；执行日期 2026-11-28
- **结论：骨架建成并通过开发模式真实 Electron 验证（11/11 PASS）；Forge package 成功；未修改 WP-01/UI-00 原型；未开发 UI-01 或任何业务功能。** 打包产物在当前 shell 环境无法维持运行（与已验收 WP-01 产物相同症状），标记 **NOT VERIFIED**，不伪造 PASS。等待负责人验收。

## 1. 基线与实施前记录

- 开工实际：`git rev-parse HEAD = 09ca9be77f0096d13ae98e95b53722b0e4f5015a`、branch=`main`、`status --porcelain` 为空、`apps/` 不存在、无根 `package.json`/`pnpm-workspace.yaml`/lockfile——与预期完全一致。
- WP-01 研究：读取其 package.json、pnpm-lock、Forge/Vite 四份配置、Main(393 行)、Preload、Contracts、Renderer、IPC 与回归脚本。复用其已验证技术方案（Forge 8 + Vite plugin + Electron 45.5.0 + React 19.3.1 + TS 7、contextIsolation/sandbox/noNodeIntegration、sender/frame 白名单、导航/新窗口拒绝、dev/prod CSP 分离），**不复制原型目录**。

## 2. WP-01 → APP-00 文件映射（复用方式）

| WP-01 源 | APP-00 新文件 | 复用与调整 |
|---|---|---|
| `package.json` | `apps/desktop/package.json` | 版本全部沿用；删 zod/vitest/worker 相关；新增独立 lockfile |
| `pnpm-workspace.yaml` / `.npmrc` | 同名 | 相同 hoisted 设置（Forge 8 要求） |
| `forge.config.ts` | 同名 | 沿用 Forge 8 + plugin-vite；去掉 worker entry、test hook 构建；outDir=`out` |
| `vite.main/preload/renderer.config.ts` | 同名 | 沿用 external electron、prod meta CSP（无 frame-ancestors in meta） |
| `tsconfig.json` / `index.html` | 同名 | 沿用，标题改 JY-OS |
| `src/contracts.ts` | `src/shared/contracts.ts` | 仅保留单一 `jyos:ping` channel 与 `DesktopApi.ping`；删 mock task/file/safeStorage/UI_READY |
| `src/main/main.ts` | `src/main/main.ts` | 重写：安全底座沿用，精简为仅 BrowserWindow + Ping；dev-only CDP flag（生产永不开放） |
| `src/preload/preload.ts` | 同名 | 仅 contextBridge 暴露 `ping()` |
| `src/renderer/App.tsx` + `main.tsx` | `src/renderer/main.tsx` | 极简启动页 + Ping 按钮 + 自动 Ping；无工作台/导航/假数据 |

正式运行时**不引用** `prototypes/**`（无路径别名、软链或跨目录 import）。

## 3. 正式目录结构（实际）

```
apps/desktop/
├── package.json / pnpm-lock.yaml / pnpm-workspace.yaml / .npmrc
├── forge.config.ts / vite.main.config.ts / vite.preload.config.ts / vite.renderer.config.ts
├── tsconfig.json / index.html
├── src/main/main.ts
├── src/preload/preload.ts
├── src/renderer/main.tsx
├── src/shared/contracts.ts
└── evidence/  (验证脚本、日志、三张真实 Electron 截图、SHASUMS256.txt)
```

## 4. 实际技术版本（与 WP-01 一致，无升级）

Node 24.22.3 / pnpm 12.23.0 / Electron 45.5.0 / Electron Forge 8.0.1 / @electron-forge/plugin-vite 8.0.1 / Vite 8.3.8 / React 19.3.1 / TypeScript 7.0.2 / oxlint 1.95.0 / @vitejs/plugin-react 6.3.0。依赖仅 react、react-dom + 上述 devDependencies；无 Tailwind/Base UI/业务 SDK。

## 5. 安全设计（实际落实于源码）

- BrowserWindow：`contextIsolation: true`、`sandbox: true`、`nodeIntegration: false`、`webSecurity: true`。
- Preload：仅 `contextBridge.exposeInMainWorld('jyosDesktop', { ping })`；无 ipcRenderer/Node/通用 invoke 泄漏（运行时实测 PASS）。
- IPC：唯一 `jyos:ping` handler；`isTrustedSender()` 校验 webContents id、mainFrame、origin/file:// 白名单；未知 channel 由 Electron 拒绝。
- 导航：`will-navigate` + `will-frame-navigate` 白名单拒绝；`setWindowOpenHandler` 一律 deny（实测 PASS）。
- CSP：dev header（仅注入 Vite origin + HMR ws）、prod meta（严格，无 frame-ancestors）；生产不关闭 webSecurity。
- CDP：仅 `!app.isPackaged` 且 CDP.flag 存在时开启；打包应用永不监听调试端口（代码中 `app.isPackaged` 分支明确禁用，静态与运行时均确认）。
- 无 safeStorage、无 shell、无任意文件访问、无 worker/后台任务。

## 6. 测试命令与实际退出码

| 命令 | 结果 |
|---|---|
| `pnpm install` | exit 0（独立 lockfile，版本与 WP-01 一致） |
| `pnpm typecheck` | exit 0 |
| `pnpm lint` | exit 0（0 warnings / 0 errors） |
| `pnpm package`（Forge） | exit 0（产物 `out/JYOS-Desktop-win32-x64/JYOS-Desktop.exe` + app.asar 11.4 MB）；见下方离线打包说明 |
| `node evidence/app00-dev-verify.mjs` | exit 0，SUITE_RESULT `PASS 11 / FAIL 0` |

**离线打包说明**：本机网络无法访问 GitHub 下载 Electron zip/SHASUMS。经 `@electron/get` 官方 checksums.json 校验一致的本地 Electron 45.5.0 zip 已放入其缓存正确路径；`pnpm package` 期间通过 `NODE_OPTIONS=--import` 注入构建期 shim，仅本地提供 `SHASUMS256.txt`（内容来自该官方 checksums.json），二进制完整性仍被校验。该 shim 在 /tmp、不在项目源码、不改变产品运行时。

## 7. Electron 运行验证（真实应用）

开发模式因 Forge Vite 插件在当前非 TTY shell 未启动 renderer dev server，验证脚本显式启动 Vite renderer server 并注入标准 `MAIN_WINDOW_VITE_DEV_SERVER_URL`（Forge 本应提供），然后直接启动 Electron 主进程——**产品代码未改**。证据 `evidence/app00-dev-verify.jsonl`：

- D1 Renderer 挂载 PASS（url `http://localhost:5188/`）
- D2 自动 Ping PASS（`成功 · pong · win32`）；D3 手动点击 Ping PASS
- S1 最小 API 仅 `ping` PASS；S2 无 Node/ipcRenderer 泄漏 PASS；S3 无通用 invoke PASS
- S4 未知导航被拒 PASS；S5 新窗口被拒 PASS
- 三张真实 Electron 截图：1920×1080、1366×768、1280×720（存 evidence/）

## 8. 打包产物验证与限制（NOT VERIFIED）

- Forge package 成功、产物结构与 app.asar 内容经检查正确（main.cjs/preload.cjs/renderer/index.html 均在 asar 内正确路径）、生产 CSP meta 已注入。
- 打包 exe 在当前 shell/PowerShell 环境启动后立即退出，仅输出 crashpad `CreateFile` 错误；**已验收的 WP-01 打包产物在当前环境同样立即退出**，判定为环境限制而非 APP-00 代码问题。因此"打包产物实际启动 + Ping"标记为 **NOT VERIFIED**，未用静态搜索伪造运行时证明。
- 生产 CDP 未开放（代码中明确禁用；无法用 CDP 验证打包应用本身也印证此点）。

## 9. Git 与交付关系

- 开工 HEAD `09ca9be…`；实现提交 `9a7ea9d2f27ef99efb01959a76fcaa81e007f79a`（`feat(app-00): 建立 apps/desktop 正式 Electron 应用骨架与最小 Ping IPC`）。
- 提交前 `git diff --cached --stat` 已审查：20 个文件全部在 `apps/desktop/**`，无 WP-01/UI-00/根配置/无关文件。
- 未 push 远程。交付文档提交 `b2b51df1cbaba4b5c41ad3df3f650e74f8663611`（最终 HEAD，branch=main、`git status --porcelain` 为空、无 remote）。

## 10. 修改文件清单

仅 `apps/desktop/**` 20 个新文件（详见 §3 目录树与 evidence/）；另新建本 Handoff 与 review bundle。未修改任何既有文件。

## 11. 未完成项与风险

- **打包产物运行时验证 NOT VERIFIED**（环境限制，WP-01 同症状）；需在具备 GUI 会话的负责人环境复核。
- Forge `pnpm start` 在当前非 TTY shell 未自动启动 renderer dev server；验证脚本以显式 Vite server + 标准环境变量补足，产品代码无需改动；在常规 TTY 环境应正常。
- 未做 UI-01/业务功能（本轮禁止）；未做 make（zip 分发包）验证。

## 12. 停止

完成后立即停止。未开始 UI-01、UI-02、UI-02、WP-02～WP-05；未接入模型/画布/Agent/Skills/MCP/视频/换装业务。等待 ChatGPT 项目负责人验收。
