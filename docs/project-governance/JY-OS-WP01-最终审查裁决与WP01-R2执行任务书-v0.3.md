# JY-OS WP-01 最终审查裁决与 WP-01-R2 执行任务书

- 文档版本：v0.3
- 签发日期：2026-11-26
- 签发角色：项目负责人 / 总架构师（ChatGPT）
- 项目目录：`D:\源码开发\JY-OS`
- 审查依据：P0 执行报告、WP-00 技术调研/兼容矩阵/许可证清单/决策建议、WP-01 测试计划与 v0.1/v0.2 报告、WP-01-R1 handoff、参考机配置 v0.2、此前负责人裁决 v0.2
- 裁决状态：**WP-01 核心技术路线通过；WP-01 整体仍为 CONDITIONAL；只授权 WP-01-R2 收尾，不放行 WP-02～WP-05 或正式产品开发。**

---

## 1. 最终裁决摘要

### 1.1 已验收

1. **P0 治理准备：通过。** 三份治理文件落位并做 SHA-256 字节一致性核验；`.gitignore`、README、AGENTS.md、基线勘误文件及本地 Git 治理已建立。Git 已形成提交历史，当前保持本地 `main`、无 remote、不推送。
2. **WP-00 技术调研：通过。** 技术调研、版本兼容矩阵、依赖许可证清单和决策建议书已交付，主要风险有证据标注。
3. **桌面技术路线的可行性：通过。** Electron 45.5.0 + Forge 8.0.1 + Forge Vite Plugin 8.0.1 + Vite 8.3.8 + React 19.3.1 + TypeScript 7.0.2 + Oxlint 1.95.0，在本机完成依赖安装、类型检查、lint、构建和 Windows ZIP 打包。
4. **主机 Node 基线复验：通过。** Node 24.22.3 / pnpm 12.23.0 下 install、typecheck、lint、make 已有实际结果。
5. **utilityProcess 技术可行性：初步通过。** 独立进程、模拟任务进度和取消有实测记录；但不代表正式任务引擎已验收。
6. **内存采集方法与镜像校验：通过方法验证。** 空闲内存已有 61 秒采样，镜像来源与校验信息已记录。因当时 Renderer 白屏，该内存结果只能作为“白屏原型状态基线”，不能作为可用桌面工作台的最终空闲内存基线。

### 1.2 未验收 / 阻断项

| 项目 | 当前状态 | 裁决 |
|---|---|---|
| R1-02：React Renderer 白屏、UI→IPC 往返 | **FAIL** | P1 阻断；必须定位根因并修复验证 |
| R1-03：原生文件对话框取消/选择的完整交互路径 | **PARTIAL** | 必须补齐真实交互路径；逻辑等价测试不能替代系统对话框测试 |
| R1-04：冷/热启动分组 | **PARTIAL** | 必须按统一定义补齐两组各至少 3 次 |
| R1-05：空闲内存 | 方法 PASS，产品基线暂不采纳 | 因采样时 Renderer 未成功渲染，修复后需重测 |
| R1-07：CSP 缺失、IPC senderFrame 未校验 | **PARTIAL / P1 安全缺口** | 必须在本轮原型修复并通过独立 QA |
| 异步 safeStorage 能力验证 | 未见交付证据 | 补一个假值能力测试；不得使用真实凭证 |
| ZIP 解压到干净目录后启动 | 未见完整证据 | 必须验证；不能仅以 ZIP 生成成功代替 |
| Vitest 最小测试链路 | 未见交付证据 | 补一个最小 smoke test，确认 TS7/Vite 环境可运行 |
| 独立 QA | 未满足独立性证明 | 必须由不同 Agent / 不同会话复核，不接受实现 Agent 自审代替 |

**结论：WP-01 不能标记为 PASS。** 当前 `CONDITIONAL` 状态维持。白屏是本轮最重要的功能性失败；CSP 与 senderFrame 缺失是明确安全缺口。不能以“它只是 spike”或“Stage 1 再做”绕过本次已批准的 WP-01 验收条件。

---

## 2. 技术路线正式确认

下列方案作为 Stage 0 后续原型的工程基线；不是永久锁死的版本，也不等于 Stage 1 正式产品开发授权。

| 领域 | 当前批准基线 | 约束 |
|---|---|---|
| 桌面容器 | Electron 45.5.0 | 先继续；建立后续安全升级与回归机制 |
| 构建 | Electron Forge 8.0.1 + plugin-vite 8.0.1 + Vite 8.3.8 | 保留 `.cjs` 产物约定 |
| UI | React / React DOM 19.3.1 | Renderer 必须实际可渲染、可交互 |
| 类型系统 | TypeScript 7.0.2 | Stage 0 后续默认；不得无批准引入双 TS |
| Lint | Oxlint 1.95.0 | 与 TS7 配套；规则和实际运行命令写入文档 |
| 主机 Node | Node 24.22.3 | `.nvmrc` / `.node-version` 锁定；与 Electron 内嵌 Node 区分记录 |
| 包管理 | pnpm 12.23.0 | 只保留一个权威 lockfile；Corepack 版本须满足已验证要求 |
| 画布 | 未选型 | WP-02 实测前不冻结 React Flow / PixiJS / 混合方案 |
| SQLite 驱动 | 未选型 | WP-03 验证 prebuild / ABI 后再定 |
| 任务执行器 | utilityProcess 为强候选 | WP-03 继续验证崩溃、恢复、资源释放和并发 |
| Agent / MCP | 仅接口与 Mock 方案 | WP-04 前不接真实 Server、真实密钥或收费模型 |

### 2.1 `packageManager` 位置的口径统一

本次 spike 是独立验证包，`packageManager: "pnpm@12.23.0"` 放在 `prototypes/desktop-shell-spike/package.json`，`.nvmrc` 与 `.node-version` 放在仓库根目录。**本次接受该结构作为独立 spike 的局部配置**，不要求为验证原型新建生产 workspace。

后续真正建立根 workspace 时，必须在 ADR/勘误中明确唯一权威的 `packageManager` 声明位置，不得出现多个互相冲突的版本来源。

### 2.2 参考机基线

接受 `JY-OS Reference Machine R1`：Windows 11 Pro Build 26200、i9-11900 8C/16T、31.72GB RAM、RTX 3070 Ti 8192MiB、驱动 610.88、1920×1080、Samsung NVMe、Console 非 RDP、存在 GameViewer/Oray 虚拟显示适配器、电源计划未知。图形性能报告仍必须记录显示输出环境。

---

## 3. WP-01-R2 补充收尾授权

**只授权修复与验证当前 Electron spike，不授权产品功能开发。**

### R2-01：定位并修复 Renderer 白屏（最高优先级）

1. 保留当前失败证据和原始截图，不得覆盖。
2. 在开发模式收集 Main 日志、Renderer DevTools Console、Network failed requests、Vite 服务日志、`did-fail-load` / `render-process-gone` 等事件；不得只凭猜测修改配置。
3. 逐项确认：Vite dev server 端口与 URL、`/` 页面响应、`/@vite/client`、Renderer entry module、React runtime、React root mount、Preload 加载状态、`window` 桌面 API 是否存在。
4. 提供根因说明：具体错误、发生层、复现步骤、修复差异。若最终原因不明，报告中必须写“未定位”，不得宣称已修复。
5. 在可交互桌面中实际看见 React 页面；点击 IPC Ping 后 UI 显示 `pong` 与 `win32`。保存截图和完整日志。
6. 至少验证一次 ZIP 解压到全新临时目录后的 packaged 启动，确认不是只有 dev 模式可用。
7. 启动就绪定义统一为：Renderer React 已挂载并通过 IPC readiness handshake；`did-finish-load` 只能作为内部加载指标，不能单独代表“用户可用”。

### R2-02：CSP 与 IPC sender 校验

1. 在 Renderer 加入适配开发与生产环境的限制性 CSP。开发 HMR 所需例外必须严格限定到本地 dev server，并说明原因；生产 CSP 不得沿用宽松开发策略。
2. 所有 `ipcMain.handle` / `ipcMain.on` 处理器统一验证调用来源：拒绝 `senderFrame === null`、非预期 WebContents、非主 frame、非允许的 origin/URL。开发和 packaged 环境分别验证。
3. 继续保持 `nodeIntegration: false`、`contextIsolation: true`、`sandbox: true`、`webSecurity: true`。
4. Preload 只暴露最小逐项 API；不得暴露原始 `ipcRenderer`、任意 Node API 或任意文件路径读写。
5. 增加负向测试：来源不匹配、iframe/子 frame（可构造时）、空 senderFrame、非法参数均应拒绝；合法主窗口 IPC 正常。
6. **必须由独立 QA Agent/独立会话复核源码与测试**，输出文件路径、行号、测试步骤和结果。实现 Agent 的自检不能替代独立 QA。

Electron 官方安全清单明确建议定义限制性 CSP，并默认验证所有 IPC 消息的 sender；官方说明 iframe/子 frame 在某些场景也可能发送 IPC。参考：
- https://www.electronjs.org/docs/latest/tutorial/security
- https://www.electronjs.org/docs/latest/api/structures/ipc-main-invoke-event

### R2-03：文件对话框与文件安全实际交互

在专门创建的临时测试目录中实际操作系统文件对话框：

1. 打开对话框后点击取消，UI 明确显示取消状态，不报未处理异常。
2. 选择小于 256KiB 的 UTF-8 文本，读取成功。
3. 选择恰好 256KiB 的文本，按规格处理成功；说明若 UI 预览截断，截断长度与原文件读取上限分别是什么。
4. 选择 256KiB + 1 byte 文件，明确拒绝并返回可理解错误。
5. 非文本/无效 UTF-8 按明确契约安全拒绝或替换处理，不崩溃。
6. 从 Renderer 无法传入任意磁盘路径直接读取；只能由 Main 端打开系统对话框并校验选择结果。
7. 确认该原型没有写文件、删除文件、目录遍历等未授权能力。
8. 保存操作截图与原始日志。只使用测试文件，不碰用户真实资料。

### R2-04：冷/热启动数据集

统一术语，避免声称已清空 Windows 文件缓存：

- **冷应用进程启动**：确认该应用所有进程已退出后启动；OS 文件缓存不主动清空、不声称冷缓存。
- **热启动**：在同一 Windows 会话内，应用已成功运行并访问过相关资源，完全退出后再次启动。

每组至少 3 次。每次记录：
- 外部启动命令/进程创建 → Renderer `APP_UI_READY` 的端到端时间；
- Main 模块加载 → `did-finish-load` 的内部时间；
- `did-finish-load` → `APP_UI_READY` 的 Renderer 初始化时间。

保留旧 5 次与 9 次数据，标记为 preliminary，不覆盖。每组输出原始数据、均值、中位数、最小值、最大值和测试环境。不得把 `did-finish-load` 独自表述为用户可交互启动完成。

### R2-05：空闲内存复测

此前 R1-05 的方法可保留，但因 Renderer 白屏，旧数值不作为可用 UI 基线。完成 R2-01 后重新运行：
- 稳定 60 秒后采样至少 60 秒，约每秒一次；
- 记录主进程、Renderer、GPU、Utility 等所有进程 PID、Working Set、Private Bytes 与时间戳；
- 汇总每进程与进程树的 median/P95/min/max；
- 说明 Working Set 总和可能重复计算共享页；
- 提交原始 CSV/JSONL。

### R2-06：补齐 WP-01 原授权中的小项

1. 使用假测试值验证 Electron 异步 `safeStorage` 能力（可用性、加密、解密 round-trip、不可用时行为）；不得保存真实凭证或将明文写日志。
2. 增加一个最小 Vitest smoke test，在 Node 24.22.3 环境执行并记录结果。
3. 用当前实际 AI 编程工具/IDE 做一次 TypeScript 符号跳转和类型错误诊断验证；如工具无此能力，如实标记，不得把未测写成通过。
4. 对 ZIP 解压到干净临时目录后的启动结果归档。

### R2-07：Git 与交付核验

1. 检查 `main`、无 remote、不推送、工作区干净。
2. 重新核对最新 `HEAD`。现有材料分别出现 `1b38342` 与后续反馈中的 `13b4289`，最终交付必须给出唯一、准确的最新 commit hash 和 `git log -5 --oneline`。
3. 报告 v0.2 必须有醒目的当前状态摘要；历史 v0.1 记录可保留，但不得让旧表格被误读为当前状态。`WP01-handoff.md` 为唯一当前汇总入口。
4. 原型仍放在 `prototypes/desktop-shell-spike/`，不得迁入 `apps/` 或当作产品代码。
5. 不提交 Electron 二进制、安装包、`node_modules`、`out*`、缓存、`.git` 压缩包、真实凭证或不必要的个人绝对路径。

---

## 4. 独立 QA 要求

QA 必须由不同 Agent 或至少独立会话承担，不能由实现 Agent 用“自审”替代。QA 需直接检查本次原型源码和测试证据，并至少复核：

- React 白屏根因与修复是否真实；
- IPC 正向和负向测试；
- CSP 开发/生产差异；
- senderFrame / main-frame / origin 验证；
- Preload API 暴露面；
- 文件对话框取消与大小边界；
- Utility Process 取消后进程是否实际退出；
- 打包产物可在干净目录启动；
- 测试数据、Git 提交和文件清单是否可复现。

QA 交付：`docs/architecture/stage0/handovers/WP01-R2-qa-review.md`，每条问题必须含严重等级、文件路径/行号、复现步骤、结果和修复建议。

---

## 5. 允许修改范围与明确禁止事项

允许：
- `prototypes/desktop-shell-spike/`
- `docs/architecture/stage0/handovers/`
- `docs/architecture/stage0/` 中 WP-01 报告、测试证据和兼容矩阵追加记录
- 与 WP-01-R2 直接相关的 `.gitignore` 小幅补充（不得删除现有安全规则）

禁止：
- 创建正式 `apps/`、`packages/` 业务模块；
- 开发首页、Agent 产品页、画布产品页、应用中心或任何真实业务功能；
- 开始 WP-02 / WP-03 / WP-04 / WP-05；
- 安装 MSVC、Windows SDK、Visual Studio Build Tools、Rust；
- 接入真实模型、MCP Server、真实 API Key 或生产中转站；
- 设置 Git remote 或推送；
- 清理/删除未知文件或通过绕过安全策略完成操作。

---

## 6. WP-01-R2 完成标准与后续门禁

WP-01 只有在以下事项全部满足后，才可申请最终验收：

- [ ] Renderer 不再白屏，真实 UI 可见且 React 已挂载。
- [ ] UI 点击 IPC Ping，界面显示 `pong` / `win32`，有截图和日志。
- [ ] CSP 存在且限制性策略经 dev / packaged 验证。
- [ ] 每个 IPC handler 有来源校验，负向测试通过。
- [ ] 文件对话框取消、有效文件、大小边界、超限拒绝均有真实交互证据。
- [ ] 冷应用进程启动与热启动各至少 3 次，定义、原始数据、统计齐全。
- [ ] 完整 UI 状态下重新取得空闲内存数据。
- [ ] 异步 safeStorage 假值 round-trip 测试完成。
- [ ] Vitest smoke test 通过。
- [ ] ZIP 干净目录启动通过。
- [ ] 独立 QA 报告完成，无未关闭 P0/P1 问题。
- [ ] handoff、代码证据包、Git HEAD 与工作区状态一致。

**全部满足后，项目负责人再裁决是否通过 WP-01 并放行 WP-02。** WP-02 仍只限无限画布技术验证，不代表正式画布产品开发。WP-03、WP-04、WP-05 仍未授权。

---

## 7. 后续 AI 的最小交付格式（强制）

用户不再转发长篇聊天记录。每次只交：

1. `docs/architecture/stage0/handovers/WP01-R2-handoff.md`（2–4 页，含结论、测试矩阵、Git HEAD、变更文件、风险、证据路径）；
2. `docs/architecture/stage0/handovers/wp01-r2-review-bundle.zip`（仅当负责人需要代码审查时；建议控制在 100–300KB，按真实源码体积为准）。

压缩包仅包含：相关原型源码、配置、lockfile、必要测试脚本、精简原始证据、截图。禁止包含 node_modules、Electron 二进制、安装包、`out*`、`.git`、缓存、真实凭证和无关大文件。

交付摘要必须明确 PASS / PARTIAL / FAIL / NOT RUN，不得只报成功项。若某项因 GUI/环境限制无法完成，写明阻塞原因与最小人工操作要求，不得伪造通过。

---

## 8. 当前项目状态

| 工作 | 状态 |
|---|---|
| P0 治理准备 | **通过** |
| WP-00 技术调研 | **通过** |
| WP-01 核心技术可行性 | **通过** |
| WP-01 整体验收 | **CONDITIONAL，未通过最终门禁** |
| WP-01-R2 | **本文件授权执行** |
| WP-02 无限画布 | **未授权** |
| WP-03 数据与任务引擎 | **未授权** |
| WP-04 Agent / MCP | **未授权** |
| WP-05 Stage 0 独立总 QA | **待 WP-00～WP-04 后执行**；WP-01 本次另需针对性独立 QA |
| Stage 0 架构冻结 | **未完成** |
| Stage 1 正式产品开发 | **未放行** |

**项目负责人最终意见：** 这轮已证明 JY-OS 所选桌面技术栈具备落地可行性，这是实质进展。但一个打开后出现白屏的桌面程序不能被验收为可用桌面底座；缺失 CSP 与 IPC 调用来源校验也不能留作“以后再说”。先把这套最小原型真正跑通、加固并由独立 QA 复核，再进入画布技术验证。
