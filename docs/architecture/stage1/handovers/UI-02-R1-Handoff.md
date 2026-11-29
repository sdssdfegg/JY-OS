# UI-02-R1 Handoff — Renderer MIME / 白屏修复

## 状态
- 工作分支：`fix/ui-02-r1-renderer-mime`
- 基线：`feat/ui-02-launcher`（UI-02 交付分支）
- 本工作包仅修复 Renderer 启动接线；未合并 main。
- 本次根因修复已提交，等待负责人独立审查与 Windows 实机复测。

## 用户现象
Windows 启动器能够打开 Electron 窗口，但工作台区域白屏。DevTools 报告：
`Failed to load module script: Expected a JavaScript-or-Wasm module script but the server responded with a MIME type of "text/plain"`。

## 根因
Electron Forge 8 的 VitePlugin 将 `MAIN_WINDOW_VITE_DEV_SERVER_URL` 和 `MAIN_WINDOW_VITE_NAME` 作为 Vite 构建期全局常量注入主进程代码；它们不是运行时 `process.env` 环境变量。

原主进程从 `process.env` 读取这两个值，开发服务器地址因此可能为空，窗口加载逻辑便退回 `loadFile(index.html)`。这样加载的是原始 HTML 文件，其入口脚本 `.tsx` 没有经过 Vite 转换，浏览器便把它当作不正确 MIME 类型的模块拒绝执行，形成白屏。

## 修改内容
仅修改 `apps/desktop/src/main/main.ts`：
1. 声明 Forge VitePlugin 注入的两个编译期全局常量。
2. `allowedOrigins()` 使用注入的开发服务器地址构建可信来源白名单。
3. `installCsp()` 使用相同地址构造开发 CSP 的 HTTP 与 WebSocket 来源。
4. `createWindow()` 使用注入的开发服务器地址调用 `loadURL()`；生产环境继续按注入的 Renderer 名称定位打包后的 HTML。
5. `isOwnFileUrl()` 使用相同 Renderer 名称验证本应用自己的 file URL。
6. 检查结果：主进程中这两个 Forge 变量的旧 `process.env` 读取已全部清除。

## 安全边界
- 未修改 Preload、IPC 契约、BrowserWindow 安全选项、导航限制、新窗口策略、CDP 行为。
- 未关闭 CSP，未降低 `contextIsolation`、`sandbox`、`nodeIntegration` 或 `webSecurity`。
- 开发 CSP 仍包含 Vite HMR 所需的 `unsafe-eval`，所以 Electron 在开发模式显示 Insecure Content-Security-Policy 警告是预期的开发模式警告；生产 CSP 仍不包含 `unsafe-eval`。这条警告不是本次 MIME 白屏的根因。
- Electron `console-message` 事件参数弃用提示与本次白屏无关，本工作包未处理。

## 验证事实与限制
- 已通过 GitHub 源码回读确认：`MAIN_WINDOW_VITE_DEV_SERVER_URL` 和 `MAIN_WINDOW_VITE_NAME` 的引用均改为编译期全局常量，旧 `process.env` 引用计数为 0。
- 已回读确认修改仅针对上述主进程接线。
- 当前环境未执行 Windows Electron GUI，因此**不能宣称白屏已在用户机器上实测修复**。
- 尚待：下载本分支 ZIP，在 Windows 双击根目录 `启动 JY-OS.bat`，确认工作台页面显示、左侧导航可切换页面；关闭窗口后启动进程正常退出。
- 若仍白屏，应收集新的启动器控制台完整日志和错误截图，再继续定位；不要通过关闭 CSP 或绕过安全校验处理。

## 停止点
本工作包提交后停止，不合并 `main`，等待负责人审查与用户 Windows 复测结果。
