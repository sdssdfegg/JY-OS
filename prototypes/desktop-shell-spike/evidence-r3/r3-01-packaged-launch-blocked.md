# R3-01 Packaged ZIP 真实交互桌面启动验证 — BLOCKED / FAIL

- 日期：2026-11-26
- 结论：**BLOCKED-ENV / FAIL** — 未验证成功，不解释为通过。按裁决 v0.4 §R3-01.2/7 停止自动化尝试，提供人工验证步骤。
- **最终候选 ZIP**：`prototypes/desktop-shell-spike/out-r3ship/make/zip/win32/x64/JYOS-Desktop-Spike-win32-x64-0.0.1.zip`
- **最终 ZIP SHA-256**：`7733165760cb563677d46e22e8b09d3a8407ec31ae594bfe18a1078941513e17`
- **最终 ZIP 大小**：161,078,659 bytes
- 解压目标（全新 NTFS 目录，非开发目录、未复用旧目录）：`D:\源码开发\JY-OS\prototypes\.tools\r3-ship-launch\final-1795676396\`
- EXE：`...final-1795676396\JYOS-Desktop-Spike.exe`
- 解压目录内 flag 文件：**0 个**（已排除 R2 空 CDP.flag 干扰假设）
- 该最终包含生产 meta CSP（见 R3-04 证据）与 CDP isPackaged guard。

## 1. 会话与环境判定（[本机实测]）

```text
SESSIONNAME = Console
quser: >windows  console  2  运行中
explorer.exe: SessionId=2, HasWindow=True （真实桌面 shell 存在）
当前 PowerShell SessionId = 2
[Environment]::UserInteractive = True
query session: services(0 断开) / >console(2 运行中)
```

结论：**当前 Agent 运行在 Session 2 Console 交互会话**，UserInteractive=True，explorer 桌面壳在运行。但 packaged exe 仍无法产生窗口。

## 2. 尝试记录（[本机实测]）

| # | 方式 | 命令/条件 | 结果 |
|---|---|---|---|
| 1 | Bash spawn | 从全新解压目录 spawn exe，stdio pipe | exit=0，无 stdout/stderr，无进程残留 |
| 2 | PowerShell 前台 | `& $exe`、`ELECTRON_ENABLE_LOGGING=1`、`ELECTRON_ENABLE_STACK_DUMPING=1` | EXIT=0，stdout/stderr 全空 |
| 3 | PowerShell Start-Process | `Start-Process -PassThru`，无重定向，等 6s | `HasExited=True, ExitCode=0`；无 JYOS/electron 进程、无窗口 |
| 4 | Windows 事件日志 | Application，最近 5 分钟，匹配 JYOS/electron | 无条目 |
| 5 | asar 入口检查 | `@electron/asar listPackage` | 存在 `\.vite\build\main.cjs`、`preload.cjs`、`renderer/main_window/index.html` |
| 6 | Node 模式加载 | `ELECTRON_RUN_AS_NODE=1` require main.cjs | 报 `Cannot find module 'electron'`（预期：Node 模式无 electron 模块），证明 main.cjs 文件被成功定位与解析 |

**共同结果**：所有路径下 packaged exe 均 exit=0、无窗口、无 APP_READY、无 stdout/stderr、无崩溃事件日志。按裁决 §R3-01.7，`exit=0` 但无 UI/无 APP_READY 仍为 FAIL/BLOCKED。

## 3. 代码层已排除的假设

- R2 遗留空 `CDP.flag` 触发 remote-debugging switch：**已排除**（本次全新解压目录无任何 flag；且 R3 已将 CDP hook 加 `!app.isPackaged` 条件，packaged 永不启用调试端口）。
- asar 入口缺失：**已排除**（listPackage 见 main.cjs/preload/renderer html）。
- 非交互会话：**已排除**（Session 2 Console、UserInteractive=True、explorer HasWindow=True）。
- dev 模式 vs packaged 二进制差异：dev（forge start → electron.exe 加载磁盘 app）可正常显示 UI/CDP；packaged（asar）不能。差异在 packaged 启动路径，根因未在自动化会话中定位。

## 4. 最小人工验证步骤（需负责人/用户在真实桌面执行）

1. 打开文件资源管理器，进入 `D:\源码开发\JY-OS\prototypes\.tools\r3-clean-launch\fresh-1795675794\`（或从上述 ZIP 重新解压到一个**全新**目录）。
2. 双击 `JYOS-Desktop-Spike.exe`（不要用命令行/管道启动）。
3. 观察是否出现标题为 "JY-OS WP-01 Desktop Shell Spike" 的窗口，React 页面是否可见（含 IPC Ping / Open Text File / Run Mock Task / Cancel Task 四个按钮）。
4. 点击 **IPC Ping**，确认页面显示 `IPC Ping: pong / win32`。
5. 按 F12 打开 DevTools → Network，刷新页面，抓取任一文档请求的 `Content-Security-Policy` 响应头，确认：含 `default-src 'self'`、`script-src 'self'`，**不含** `unsafe-eval`、不含 `127.0.0.1:5188`、不含 `*`。
6. 在 DevTools Console 执行 `typeof window.spike`、`Object.keys(window.spike)`，确认 API 面为最小集合。
7. 截图保存窗口与 IPC Ping 结果、CSP 响应头。
8. 若窗口未出现：记录双击后的任何错误对话框、Windows 事件查看器 → Windows 日志 → 应用程序 中 JYOS/electron 相关条目。

## 5. 未闭环项

- R3-01 packaged 启动：BLOCKED（需上述人工步骤）
- R3-02 packaged CSP / 安全行为：BLOCKED（依赖 packaged 启动）
- R3-03 packaged safeStorage：BLOCKED（依赖 packaged 启动）
- 在人工验证完成前，WP-01 不得标记 PASS；不得将 exit=0 解释为成功。
