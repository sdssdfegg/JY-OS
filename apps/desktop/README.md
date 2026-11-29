# JY-OS Desktop（正式 Electron 应用）

## 模块职责
JY-OS 唯一正式桌面产品入口。基于 Electron 45 + Forge 8 + Vite 8 + React 19 + TypeScript 7。
APP-00 建立骨架；UI-01 落地正式桌面工作台外壳；UI-02 增加 Windows 一键启动入口。

## 入口映射
- Electron Main：`src/main/main.ts`（BrowserWindow、安全底座、Ping IPC）
- Preload：`src/preload/preload.ts`（contextBridge，仅 `ping()`）
- Renderer：`src/renderer/main.tsx` → `App.tsx`
- 共享 IPC 契约：`src/shared/contracts.ts`
- HTML 入口：`index.html`

## Windows 一键启动（推荐）
1. 下载并解压 JY-OS 仓库的 `feat/ui-02-launcher` 分支代码。
2. 安装 Node.js 22.12.0 或更高版本。
3. 启用 Corepack，并确保项目使用 `pnpm 12.23.0`。
4. 双击仓库根目录的 **`启动 JY-OS.bat`**。
5. 首次启动若检测到依赖缺失，启动器会运行 `pnpm install --frozen-lockfile`；完成后由 Electron Forge 启动 Main、Preload、Vite Renderer 和 Electron。
6. 关闭 JY-OS 窗口即可结束开发运行。启动器只会在被中断时清理自己启动的 Forge 进程树，不会按进程名称结束其他 Electron/Node 程序。

启动器会检查 Windows 平台、Node.js 版本、pnpm 版本及关键依赖。遇到环境不符合要求或依赖安装失败，会显示中文错误并保留命令窗口。

## 开发命令
在本目录执行：
```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm start
pnpm package
```

`pnpm start` 通过 `scripts/dev-launch.mjs` 执行启动前检查，再调用 Electron Forge 官方 Vite 插件管理 Main、Preload、Renderer 和 Electron 的开发生命周期。Renderer 开发服务端口由 Forge/Vite 插件配置管理；主进程使用 Forge 注入的 `MAIN_WINDOW_VITE_DEV_SERVER_URL`，不需要启动器伪造 URL 或接触 CDP.flag。

## Renderer UI 层级
```
src/renderer/
├── App.tsx                    # shell 组合（导航/工具栏/中央/上下文）
├── main.tsx                   # React 挂载 + Token 导入 + Ping 回归
├── styles/tokens.css          # 唯一正式 Token 来源（UI-00 迁移）
├── components/ui/primitives   # Button / IconButton / Badge（UI-00 迁移）
├── components/shell/          # Sidebar / Toolbar / ContextPanel
├── pages/                     # WorkbenchPage / PlaceholderPage
├── state/                     # navigation 配置 + localStorage UI 偏好
└── types/                     # 导航类型
```

## Token 与主题
- 唯一来源：`src/renderer/styles/tokens.css`（UI-00-R1B 语义 Token 体系；正式版 context 面板宽度 300px）。
- Tailwind v4 通过 `vite.renderer.config.ts` 的 `@tailwindcss/vite` 官方插件接入。
- 浅色为默认，深色通过 `<html class="dark">` 切换；主题偏好存于 `localStorage`（`jyos.ui.theme`），导航折叠与面板显隐同理，均为普通 UI 偏好，不含敏感数据。

## 安全
- `contextIsolation: true`、`sandbox: true`、`nodeIntegration: false`、`webSecurity: true`。
- Preload 仅暴露 `ping()`；无通用 invoke、无 Node API 泄漏。
- IPC sender/frame 白名单；未知导航与新窗口默认拒绝。
- 开发 CSP 仅允许 Electron Forge 注入的 Vite origin；生产 meta CSP 严格；生产不开放 CDP（仅开发模式 CDP.flag 生效）。UI-02 启动器本身不创建、读取、覆盖或删除 CDP.flag。

## 测试
- `evidence/app00-dev-verify.mjs`：APP-00 Ping/IPC 与安全回归。
- `evidence/ui01-workbench-verify.mjs`：UI-01 工作台交互与六张真实 Electron 截图。
- UI-02 的 Windows 双击、真实窗口关闭、端口冲突及进程清理仍须在 Windows 桌面环境实测；远程源码审查不能代替该项实机验证。
