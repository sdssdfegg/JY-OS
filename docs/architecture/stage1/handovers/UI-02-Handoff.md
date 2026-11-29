# UI-02 Handoff — Windows 一键启动入口

## 1. 工作包结论
**状态：远程源码实现完成，等待负责人验收；Windows 实机验收未完成。**

本工作包只增加 Windows 开发运行入口，不代表正式安装包交付，也不代表图像/视频/Agent 等业务模块已经实现。

## 2. 分支与基线
- Repository：`sdssdfegg/JY-OS`
- 工作分支：`feat/ui-02-launcher`
- 基线：UI-01 HEAD `b254b06159f544fd5d26041b5594a9901ce59f68`
- 目标：用户下载该分支后，在 Windows 安装对应 Node/pnpm 环境，双击仓库根目录 `启动 JY-OS.bat` 进入正式工作台。
- 未授权、未执行：合并 main、UI-03、修改 Electron Main/Preload/IPC/安全策略。

## 3. 本次变更
1. 新增根目录 `启动 JY-OS.bat`：
   - 从自身所在目录定位项目，不依赖用户当前工作目录。
   - 检查 Node 与 pnpm 是否可用。
   - 调用桌面项目启动脚本，错误时保留命令窗口并显示中文提示。
2. 新增 `apps/desktop/scripts/dev-launch.mjs`：
   - 检查 Windows 平台、Node.js >= 22.12.0、pnpm 12.23.0。
   - 检查 Vite、Electron、Electron Forge 依赖；缺失时按 pnpm lockfile 执行 `pnpm install --frozen-lockfile`。
   - 通过 `process.execPath` 启动 Node 子进程入口，并调用 `pnpm exec electron-forge start`。
   - 由 Electron Forge Vite 插件负责 Main、Preload、Renderer 的构建与生命周期，避免启动器绕过 Forge 构建流程。
   - 收到中断信号时，只对本启动器创建的 Forge 进程 PID 执行树级终止，不按进程名称结束其他程序。
3. 更新 `apps/desktop/package.json`：`pnpm start` 接入启动检查。
4. 更新 `apps/desktop/vite.renderer.config.ts`：
   - Renderer 仅监听 `127.0.0.1`。
   - 固定端口 `5188`。
   - `strictPort: true`，端口占用时明确失败，不自动换端口。
   - 与 Main 进程已有 CSP fallback 端口保持一致。
5. 更新 `apps/desktop/README.md`：增加下载、环境要求、启动、开发命令、安全边界和验证说明。

## 4. 范围边界
- 未修改 `src/main/main.ts`、Preload、shared IPC 契约或 Electron 安全选项。
- 启动器不创建、读取、覆盖或删除 `CDP.flag`。
- 未使用按进程名称终止 Electron/Node 的方式。
- 没有伪造 Windows 截图、运行日志或进程核验材料。
- 本工作包不生成正式安装包，不改变现有业务功能。

## 5. 验收证据与限制
### 已完成的远程检查
- 读取并核对 Forge Vite 插件配置、Renderer Vite 配置、Main CSP/开发 URL 注入逻辑、package scripts 与依赖版本。
- 对启动器、BAT、package scripts 和 Vite 配置进行了源码级核对。
- 端口设置与 Main 的默认 CSP origin `http://127.0.0.1:5188` 一致。
- GitHub 分支差异核对：保留 UI-01 基线及 UI-02 变更；未对 main 执行写入或合并。

### 尚未完成（必须如实保留）
以下项目需要真实 Windows 桌面环境，本次远程 GitHub 操作不能替代：
- 双击 BAT 的实际启动验证。
- Electron 窗口真实打开、工作台和 AI 画布占位页交互。
- 正常关闭窗口后 Forge/Vite 子进程退出情况。
- 5188 端口冲突时是否如预期立即失败。
- 依赖缺失时 frozen-lockfile 安装流程。
- 其他 Electron/Node 程序不受影响的进程核验。
- `pnpm typecheck`、`pnpm lint` 与真实 Electron GUI 回归在 Windows 环境的执行结果。

因此 UI-02 当前只能标记为**远程源码实现完成 / Windows 实机验收待完成**，不能宣称全项 PASS。

## 6. 用户使用前提
- Windows 10/11。
- Node.js 22.12.0 或更高版本。
- Corepack/pnpm 可用，项目要求 pnpm 12.23.0。
- 解压完整仓库分支内容后，双击根目录 `启动 JY-OS.bat`。
- 这是开发运行版启动入口，不是安装程序。

## 7. 停止点
UI-02 实现已停在本 Handoff。未进入 UI-03，未合并 main，等待负责人验收与后续指示。
