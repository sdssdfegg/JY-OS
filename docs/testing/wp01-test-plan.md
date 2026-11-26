# JY-OS WP-01 测试计划

- 文档版本：v0.1
- 日期：2026-11-26
- 参考机：JY-OS Reference Machine R1（见 `docs/architecture/stage0/reference-machine-profile.md`）
- 授权依据：《JY-OS Stage 0 参考机确认与 Git 治理更新 v0.1》第 3 节（WP-01 授权范围）
- 性质：技术验证测试计划，非产品验收

## 1. 测试范围（严格按授权）

1. 工具链安装与最小构建：Electron 45.5.0 / Forge 8.0.1 + plugin-vite 8.0.1 / Vite 8.3.8 / React 19.3.1 / TypeScript 7.0.2 / Oxlint 1.95.0。
2. 主进程 / 渲染进程 / Preload / 类型化 IPC。
3. 文件对话框与受限文件读写（只读、大小上限、禁止写入）。
4. 后台进程隔离：utilityProcess 模拟任务、取消、资源释放。
5. 开发模式启动、生产构建、Windows 打包（maker-zip）。
6. 启动耗时、空闲内存、构建产物大小采集。

**不在范围**：WP-02～WP-05、产品功能、真实模型/MCP/密钥、大型系统工具链安装。

## 2. 证据类型标注

每项结果标注：官方资料确认 / 本机实测 / 推断 / 待验证。

## 3. 测试环境记录（每份性能数据必附）

- 参考机 R1；OS Build 26200；分辨率 1920×1080
- 会话：Console（非 RDP）；显示：存在 GameViewer/Oray 虚拟显示适配器 → 图形指标标注"虚拟/混合显示环境"
- 电源计划：未知（不推测、不调整）

## 4. 测试用例

| ID | 用例 | 命令/步骤 | 预期 | 证据 |
|---|---|---|---|---|
| T1 | 依赖安装 | `corepack pnpm install --config.node-linker=hoisted` | 成功，生成 pnpm-lock.yaml | 命令输出 |
| T2 | 类型检查 | `pnpm typecheck`（tsc 7.0.2） | TS7 对 React JSX 无错误 | 命令输出 |
| T3 | Lint | `pnpm lint`（Oxlint 1.95.0） | 通过 | 命令输出 |
| T4 | 生产构建 | `pnpm make` 或 vite 构建 | 产物 main.cjs / preload.cjs / task-worker.cjs 生成 | 文件清单 |
| T5 | Windows 打包 | `pnpm make` → maker-zip | 生成 .zip | 产物路径 |
| T6 | 开发启动 | `pnpm start` | 窗口出现，IPC ping 返回 | 启动日志 |
| T7 | IPC 类型化 | UI 点击 IPC Ping | 返回 pong / win32 | UI/日志 |
| T8 | 受限文件读取 | UI 选择文本文件 | 只读 ≤256KB，超限拒绝 | UI/日志 |
| T9 | 后台任务隔离 | Run Mock Task | utilityProcess 独立 PID，进度到 100% | 日志 + 进程观察 |
| T10 | 取消与资源释放 | Cancel Task | 状态 cancelled，worker 退出 | 日志 |
| T11 | 冷启动耗时 | 首次 `pnpm start` 到窗口 ready | 记录毫秒 | perf-raw.jsonl |
| T12 | 热启动耗时 | 二次启动 | 记录毫秒 | perf-raw.jsonl |
| T13 | 空闲内存 | 启动后进程 RSS | 记录 MB | 测量命令 |
| T14 | 产物大小 | `measure.mjs sizes out` | 记录 MB | 命令输出 |

## 5. 采集方法

- 启动耗时：在 main 进程 `app.whenReady` 与 `BrowserWindow` did-finish-load 处打点，写入 stdout 与 perf-raw.jsonl。
- 空闲内存：用 PowerShell Get-Process 采样 Electron 进程 WorkingSet64，多次取稳定值，注明采样时刻。
- 产物大小：measure.mjs 递归统计 out/ 目录字节数。

## 6. 通过标准

- T1～T10 全部通过（命令有实际输出、无伪造）。
- T11～T14 有原始数据、测试环境、步骤说明。
- 任何失败如实报告，不删除测试、不降低断言。
- 遇到必须安装大型工具链/变更版本/扩大范围：停止并申请。
