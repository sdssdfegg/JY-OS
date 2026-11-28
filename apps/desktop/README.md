# JY-OS Desktop（正式 Electron 应用）

## 模块职责

JY-OS 唯一正式桌面产品入口。基于 Electron 45 + Forge 8 + Vite 8 + React 19 + TypeScript 7。
APP-00 建立骨架；UI-01 落地正式桌面工作台外壳。

## 入口映射

- Electron Main：`src/main/main.ts`（BrowserWindow、安全底座、Ping IPC）
- Preload：`src/preload/preload.ts`（contextBridge，仅 `ping()`）
- Renderer：`src/renderer/main.tsx` → `App.tsx`
- 共享 IPC 契约：`src/shared/contracts.ts`
- HTML 入口：`index.html`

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

## 本地运行

```bash
pnpm install
pnpm typecheck
pnpm lint
pnpm start        # electron-forge start（开发模式）
pnpm package      # electron-forge package
```

非 TTY 终端下 Forge 的 Vite 插件可能不自动启动 renderer dev server；仓库内 `evidence/ui01-workbench-verify.mjs` 提供显式 Vite server + Electron 的真实运行验证路径（仅测试用，不改产品运行时）。

## 安全

- `contextIsolation: true`、`sandbox: true`、`nodeIntegration: false`、`webSecurity: true`。
- Preload 仅暴露 `ping()`；无通用 invoke、无 Node API 泄漏。
- IPC sender/frame 白名单；未知导航与新窗口默认拒绝。
- 开发 CSP 仅允许注入的 Vite origin；生产 meta CSP 严格；生产不开放 CDP（仅开发模式 CDP.flag 生效）。

## 测试

- `evidence/app00-dev-verify.mjs`：APP-00 Ping/IPC 与安全回归。
- `evidence/ui01-workbench-verify.mjs`：UI-01 工作台交互与六张真实 Electron 截图。
