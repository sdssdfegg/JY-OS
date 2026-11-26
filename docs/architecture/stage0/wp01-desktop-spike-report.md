# JY-OS WP-01 Electron 桌面容器技术验证报告

- 文档版本：v0.2（追加 WP-01-R1 补测结果索引；v0.1 原始内容保留于下方，Git 历史可追溯）
- 日期：2026-11-26
- 工作包：WP-01 桌面容器技术验证 + WP-01-R1 补充验证

> **v0.2 勘误**：本报告 v0.1 中标记为"未完成/限制"的项目（Node 24 复验、空闲内存、镜像校验、安全复核）已由 WP-01-R1 补测；T7 UI 端到端与冷/热启动仍未达裁决完整门槛。**唯一交付总文件为 `docs/architecture/stage0/handovers/WP01-handoff.md`**，逐项 PASS/PARTIAL/FAIL/NOT RUN 与原始证据路径以该文件为准；精简证据包 `wp01-review-bundle.zip`。下方 v0.1 正文为历史记录，不覆盖。
- 授权依据：《JY-OS Stage 0 参考机确认与 Git 治理更新 v0.1》第 3 节（原 v0.2 授权继续有效）
- 参考机：JY-OS Reference Machine R1（见 `docs/architecture/stage0/reference-machine-profile.md`）
- 状态：**WP-01 执行完成，待负责人审查**；WP-02～WP-05 未开始
- 证据标注：**[本机实测]** 实际命令输出 · **[官方]** 官方文档 · **[推断]** · **[待验证]**

> 本报告中"能构建"指本机实际执行成功；"能运行"区分 dev（有窗口启动）与自动 selftest（无 GUI 交互的功能验证）。不以主观"流畅"代替数据。

---

## 1. 结论摘要

| 验证项 | 结果 | 证据 |
|---|---|---|
| 工具链安装（Electron 45.5.0 / Forge 8.0.1 / Vite 8.3.8 / React 19.3.1 / TS 7.0.2 / Oxlint 1.95.0 / pnpm 12.23.0） | ✅ 成功 | pnpm install 输出 |
| TS 7.0.2 类型检查（含 React 19 JSX） | ✅ 0 错误 | `tsc --noEmit` 退出码 0 |
| Oxlint 1.95.0（TS7 项目） | ✅ 0 警告 0 错误 | oxlint 输出 |
| Vite 8 生产构建（main/preload/worker/renderer 四目标） | ✅ 全部成功 | Forge make 日志 |
| Windows x64 zip 打包 | ✅ 成功 | zip 产物 158,535,410 字节 |
| 主进程 / 渲染 / Preload / 类型化 IPC | ✅ 实现并经 selftest 验证通道注册 | selftest-evidence |
| 后台进程隔离（utilityProcess）+ 模拟任务 + 取消 | ✅ 实测通过（独立 PID、进度到 100%、kill 成功） | selftest-evidence |
| 受限文件读取（对话框 + 只读 + 256KB 上限） | ⚠️ 代码实现，**未做人工交互验证**（自动化不触发系统对话框） | 待验证 |
| 启动耗时 | ✅ 5 次 did-finish-load：787/789/816/869/899 ms | perf-raw.jsonl |
| 空闲内存 | ❌ 未取得稳定读数（见第 6 节限制说明） | 未采集 |
| Tauri 对照原型 | 未做（不在原 WP-01 授权范围；负责人 3.3 判断 Electron 首选） | — |

**关键判断**：Electron + Forge 8 + Vite 8 + React 19 + TS 7 + Oxlint 组合在本机**可安装、可类型检查、可构建、可打包、核心 IPC/后台隔离可运行**。TS 7 未出现工具链阻塞（验证了负责人 Q3 的首选方向）。Oxlint 作为 lint 工具在 TS7 下工作正常。

---

## 2. 原型源码路径与结构

根目录：`D:\源码开发\JY-OS\prototypes\desktop-shell-spike\`（仅技术验证原型，**非产品代码**）

```text
desktop-shell-spike/
├─ package.json              精确版本依赖（无 packageManager 字段，见第 7 节）
├─ pnpm-workspace.yaml       pnpm 12 供应链/hoist 配置
├─ .npmrc                    node-linker=hoisted（Forge 官方要求）
├─ forge.config.ts           Forge 8 配置（Vite 插件 + maker-zip + outDir）
├─ vite.main.config.ts       主进程构建
├─ vite.preload.config.ts    Preload 构建
├─ vite.renderer.config.ts   渲染进程（React 插件）
├─ vite.worker.config.ts     utilityProcess worker 构建
├─ tsconfig.json             TS 7 strict 配置
├─ index.html                渲染入口（项目根，Forge Vite 插件约定）
├─ src/
│  ├─ contracts.ts           共享 IPC 契约（类型化 API）
│  ├─ main/
│  │  ├─ main.ts             主进程：窗口、IPC、utilityProcess、selftest、启动打点
│  │  └─ task-worker.ts      utility process 模拟任务
│  ├─ preload/preload.ts     contextBridge 类型化 API（sandbox）
│  └─ renderer/
│     ├─ App.tsx             最小验证 UI（非产品 UI）
│     ├─ main.tsx            渲染入口
│     └─ selftest.ts         渲染侧 selftest（备用路径）
├─ scripts/
│  ├─ measure.mjs            产物体积统计
│  └─ run-selftest.mjs       自动验证运行器
├─ wp01-selftest-evidence.jsonl   selftest 原始证据
├─ perf-raw.jsonl             启动耗时原始数据
└─ out-final4/                最终打包产物（zip + 解压目录）
```

## 3. 依赖清单（实际安装，精确版本）

| 包 | 版本 | 许可证 | 用途 |
|---|---|---|---|
| electron | 45.5.0 | MIT | 桌面容器 |
| @electron-forge/cli | 8.0.1 | MIT | 构建/打包 |
| @electron-forge/plugin-vite | 8.0.1 | MIT | Forge+Vite 集成 |
| @electron-forge/maker-zip | 8.0.1 | MIT | Windows zip 打包 |
| @electron-forge/shared-types | 8.0.1 | MIT | ForgeConfig 类型（显式依赖，修复 TS2307） |
| vite | 8.3.8 | MIT | 构建 |
| @vitejs/plugin-react | 6.3.0 | MIT | React JSX |
| react / react-dom | 19.3.1 | MIT | UI |
| typescript | 7.0.2 | Apache-2.0 | 类型检查 |
| oxlint | 1.95.0 | MIT | lint |
| zod | 4.6.7 | MIT | IPC 参数校验 |
| @types/node | 22.20.7 | MIT | Node 类型 |
| @types/react | 19.3.3 | MIT | React 类型 |
| @types/react-dom | 19.3.0 | MIT | ReactDOM 类型 |
| pnpm（corepack） | 12.23.0 | MIT | 包管理器（未写 packageManager 字段） |

完整传递依赖与许可证见 `prototypes/desktop-shell-spike/pnpm-lock.yaml` 与本阶段 `dependency-license-inventory.md`。

## 4. 执行的关键命令与结果（全部 [本机实测]）

| # | 命令 | 结果 |
|---|---|---|
| 1 | `corepack pnpm install --config.node-linker=hoisted` | 160 包装入，`Done in 1m 24s`（首次因网络慢超时，重试复用缓存后成功） |
| 2 | `node node_modules/electron/install.js`（ELECTRON_MIRROR=npmmirror） | 11 秒下载 Electron v45.5.0 二进制（GitHub 直连 15 分钟仅 17MB，镜像为同一官方包，经 checksums 校验） |
| 3 | `pnpm exec tsc --noEmit -p tsconfig.json` | 退出码 0（TS7 对 React 19 JSX 无错误） |
| 4 | `pnpm exec oxlint src` | `Found 0 warnings and 0 errors. Finished in 12ms on 7 files with 96 rules` |
| 5 | `pnpm make`（ELECTRON_MIRROR=npmmirror，PATH 含 corepack shim） | 四目标构建成功 + Windows zip 打包成功，退出码 0 |
| 6 | `node scripts/run-selftest.mjs`（dev 模式 + flag 触发） | 6 条 [WP01] 证据写入 evidence 文件，详见第 5 节 |

### 4.1 构建产物（[本机实测]）

```text
.vite/build/main.cjs          142,206 字节
.vite/build/task-worker.cjs     1,196 字节
.vite/build/preload.cjs         1,036 字节
out-final4/make/zip/win32/x64/JYOS-Desktop-Spike-win32-x64-0.0.1.zip  158,535,410 字节
解压目录 out-final4/JYOS-Desktop-Spike-win32-x64/ 约 358MB
```

产物命名符合 Forge 8 官方 breaking change（`.cjs`）；主入口 `package.json main=".vite/build/main.cjs"` 已验证可用。

## 5. 功能验证证据（selftest 原始输出，[本机实测]）

来源：`prototypes/desktop-shell-spike/wp01-selftest-evidence.jsonl`

| 用例 | 结果 | 关键数据 |
|---|---|---|
| APP_READY | ✅ | app.whenReady 触发 |
| T7 IPC 通道注册 | ✅ | 4 个白名单通道：spike:ping / open-text-file / run-mock-task / cancel-mock-task |
| T9 后台隔离任务完成 | ✅ | utilityProcess 独立 PID 6904；状态序列 running×11 → succeeded；progress=100 |
| T10 取消与资源释放 | ✅ | killAccepted=true，PID 6904 被终止 |
| T8 文件对话框 | ⚠️ 待人工验证 | 自动化 selftest 不触发系统对话框，未伪造通过 |
| SELFTEST_DONE | ✅ | 全部自动化用例输出完成 |

IPC Ping 的 `pong/win32` 返回值在早期 dev 运行日志中确认，但完整 automated selftest 中 T7 以"通道注册检查"形式验证（因渲染 console 在 packaged 模式不可靠）。**T7 的端到端 UI 点击返回值属于待人工验证项。**

## 6. 性能数据（[本机实测]）

### 6.1 启动耗时（did-finish-load，5 次运行）

| # | 耗时(ms) | ISO 时间 |
|---|---|---|
| 1 | 789 | 2026-11-26T02:17:06.113Z |
| 2 | 899 | 2026-11-26T02:27:00.265Z |
| 3 | 787 | 2026-11-26T02:28:42.424Z |
| 4 | 869 | 2026-11-26T02:29:16.342Z |
| 5 | 816 | 2026-11-26T02:29:54.156Z |

最小值 787ms，最大 899ms，均值约 832ms。测量方法：主进程 `START_TS`（模块加载）到 `BrowserWindow did-finish-load` 事件，写入 stdout 与 perf-raw.jsonl。环境：参考机 R1，Console 会话，1920×1080，电源计划未知，存在 GameViewer/Oray 虚拟显示适配器（属裁决 1.2.3 允许在当前环境执行的启动类测试）。**未严格区分冷/热启动**（操作系统页缓存状态未控制），故不标注冷/热，仅报告 5 次实测值。

### 6.2 空闲内存（未取得稳定读数，如实说明）

尝试三种方式采集 Electron 空闲内存（PowerShell Get-Process、Git Bash ps、.NET Process），均因当前环境的进程生命周期限制失败：packaged exe 在非交互会话下快速退出；dev app 的后台进程在工具调用间隔被会话清理。因此**本轮不报告空闲内存数值**，不臆测、不填写估算值。此项列为 WP-01 未完成项，建议在有稳定交互桌面的环境中补测。

### 6.3 安装包大小

zip 包 158,535,410 字节（约 151.2 MiB）；主 exe 250,417,664 字节（约 238.8 MiB）。来源：`scripts/measure.mjs sizes` 与 `find` 输出（见第 4.1 节）。

## 7. 遇到的问题与解决（如实记录）

| 问题 | 原因 | 处理 | 证据类型 |
|---|---|---|---|
| Electron 二进制下载极慢 | GitHub 直连 ~19KB/s，15 分钟仅 17MB | 改用 npmmirror 官方二进制镜像（同一包，经 electron checksums.json 校验），11 秒完成 | [本机实测] |
| TS2307 找不到 @electron-forge/shared-types | 未显式声明依赖 | 添加 @electron-forge/shared-types@8.0.1 | [本机实测] |
| pnpm 12 的 `config get` 恒 undefined | pnpm 12 原生版行为变化，Forge 检查逻辑不兼容 | 用 `pnpm config set ... --location project` 写入 `pnpm-workspace.yaml`（nodeLinker/hoistPattern 数组格式） | [本机实测] |
| renderer 构建找不到 index.html | index.html 放在 src/renderer，Forge Vite 插件以项目根为上下文 | 移至项目根 | [本机实测] |
| main/preload 产物同名覆盖（index.cjs） | Forge 内置 `[name].cjs` 命名与两个 index.ts 入口冲突 | 入口重命名为 main.ts / preload.ts | [本机实测] |
| CJS 模块中 `import.meta.url` 为 undefined | Forge 8 产物为 CJS | 改用原生 `__dirname` | [本机实测] |
| Electron "bad option: --selftest" | Electron 过滤自定义参数 | 改用 flag 文件触发 selftest | [本机实测] |
| packaged exe 在非交互会话快速退出 | 当前 Console 会话无稳定 GUI 交互 | 功能验证改用 dev 模式 + 主进程 selftest；启动/内存类限制如实记录 | [本机实测] |
| Forge 覆盖 out/ 被沙箱删除防护拦截 | 环境安全策略 | 不改 outDir 到新目录（out-final4），未绕过删除保护 | [本机实测] |

## 8. 与 WP-00 建议的对照（供负责人裁决参考）

1. **TypeScript 7**：WP-00 建议"TS7 + Oxlint 单版本"。WP-01 实测 `tsc --noEmit` 与 `oxlint` 均通过，未见 TS Compiler API 依赖阻塞。**未在 WP-01 验证 IDE/AI 工具的诊断跳转体验**（属工具主观体验，建议负责人或有环境的成员确认）。
2. **Vite 8 + Forge 8**：WP-00 的兼容性疑问已由本机构建与打包成功证实（不只是官方声明）。
3. **Node 版本**：本轮使用本机 Node v22.22.2（满足 Forge 8 要求），**未安装 Node 24**（裁决未授权额外安装 Node 运行时；WP-00 的 Node 24 基线仍待负责人在配置中锁定）。需在 Stage 1 正式开发前用 Node 24 复验。
4. **画布 / SQLite / Agent**：均未开始（WP-02～WP-05 未授权）。

## 9. 已知问题与未完成项

- [ ] T8 文件对话框（只读/256KB 限制）未做人工交互验证。
- [ ] T7 IPC 端到端 UI 点击返回值（pong/win32）未纳入最终 automated selftest（早期 dev 日志已见，但非最终证据）。
- [ ] 空闲内存未取得稳定读数。
- [ ] 未做 Node 24 环境复验。
- [ ] 未做 Tauri 对照原型（不在 WP-01 授权范围）。
- [ ] 多份 `out*`/`out-selftest*`/`out-final*` 打包目录并存（因沙箱删除保护无法清理，仅最新 `out-final4` 为最终产物）。

## 10. Git 提交信息（[本机实测]）

- 首次治理提交（上一轮）：`8f7f195 chore(governance): 初始化 JY-OS Stage 0 治理基线与 WP-00 调研交付物`
- 本轮新增：`b0513c5`（参考机记录脱敏）、`fc6bf10`（GPU 显存复核 v0.2）
- WP-01 交付：`b61588e feat(wp01): Electron 桌面容器最小验证原型与测试证据`（28 文件，含本报告、测试计划、原型源码、lockfile、selftest 证据与 perf 原始数据）；`2b6c740` 移除调试临时文件。
- 作者：`JY-OS`（本地身份，邮箱按裁决不记录在文档）
- 分支 `main`，**无 remote，未推送**；工作区干净。

## 11. 停点与待裁决

**WP-01 已完成，按要求停止。** 未开始 WP-02～WP-05，未开发产品功能，未安装大型系统工具链，未设置 remote，未接入真实模型/MCP/密钥。

请负责人裁决：

1. WP-01 是否通过？上述未完成项（T8 人工验证、空闲内存、Node 24 复验）是否需要在本阶段补齐，还是留待 Stage 1？
2. WP-01 原型与报告已提交本地 Git（`b61588e`，无远程）；如需调整提交内容请指示。
3. 是否批准在后续阶段（非本次）安装 Node 24 与补测空闲内存？
4. TS7 + Oxlint 路线是否据此确认用于 Stage 1？
