# JY-OS WP-01 最终验收裁决与 WP-01-R3 收尾任务书

- 文档版本：v0.4
- 签发日期：2026-11-26
- 签发角色：项目负责人 / 总架构师（ChatGPT）
- 项目路径：`D:\源码开发\JY-OS`
- 适用范围：WP-01、WP-01-R1、WP-01-R2 最终收尾
- 当前裁决：**WP-01 有条件验收；授权执行 WP-01-R3；WP-02 暂不放行**

---

## 1. 正式裁决摘要

### 1.1 已验收内容

以下结果根据执行报告、Handoff 和独立 AI QA 报告，作为文档级验收接受；不要求重复执行：

1. P0 治理准备、WP-00 技术调研与依赖许可证初步核查。
2. Node.js 24.22.3、pnpm 12.23.0 环境复验。
3. Electron 45.5.0、Forge 8.0.1、Vite 8.3.8、React 19.3.1 的安装、类型检查、lint、构建与 ZIP 打包。
4. TypeScript 7.0.2 + Oxlint 1.95.0 作为 Stage 1 默认候选工具链。
5. 开发模式 React UI 正常渲染与 UI → IPC Ping 往返。
6. CSP 开发模式策略、IPC sender 主要校验整改（仍须完成下方 packaged 验证和最终 QA finding closure matrix）。
7. 文件对话框取消、110B、256KiB 边界、超限拒绝、无效 UTF-8 等真实交互测试。
8. Utility Process 模拟任务、取消和 exit 事件证据。
9. 冷/热启动内部指标各 3 次、UI ready 指标及 UI 已挂载状态内存采样。接受为**原型基线数据**，不是正式产品性能 SLA；外部端到端启动时间样本不足，保留 PARTIAL 说明，不重开整个测试。
10. Vitest 基础测试、Electron 二进制镜像 SHA 校验记录。

以上属于对报告证据的接受，并不表示项目负责人已直接运行本地原型或独立检查所有源码。代码级最终复核由独立 QA 在 R3 最终 HEAD 上完成。

### 1.2 仍未通过的门禁

1. **P0：Windows packaged ZIP 在干净目录的真实交互启动尚未验证。** 自动化环境 `exit=0`、无主进程就绪证据属于未解释结果，不能等同于成功，也不能仅凭“可能是环境限制”关闭。
2. **packaged CSP 尚未验证。** 开发模式 CSP 通过不代表打包版本策略生效。
3. **正式包内容审查未最终闭环。** 上一份 Handoff 提及 ASAR 中仍有 selftest JSONL / `node_modules/.vite-temp` 等非产品内容；必须形成最终 package allowlist / denylist 证据，并排除调试入口。
4. **Git / QA 最终状态需同一 HEAD 对齐。** 先前材料出现 `13b4289`、`045c6c7`、`f60036e`、`5787ed2` 等不同时间点的提交记录。不得据此推断仓库异常，但必须以同一时点实际命令输出确定最终 HEAD、工作区状态和 QA 所审查的提交。
5. **独立 QA finding 状态表不完整。** QA 最终表明确提及 F-01、F-05、F-08、F-09、F-10、F-13，但 F-02、F-04、F-06 等项目缺少统一、明确的最终 disposition。必须补齐 F-01 至 F-13 全表。

因此 WP-01 当前为 **CONDITIONAL / 有条件验收**，不得标记为最终 PASS。

---

## 2. WP-01-R3 授权范围

本轮只进行收尾和证据闭环，不重做已通过的工具链测试，不开始产品开发。

### R3-01：Packaged ZIP 交互桌面启动（P0）

1. 从最终候选 ZIP 解压到全新本机 NTFS 目录；不得从开发目录直接启动，不得复用旧解压目录。
2. 首选由执行 Agent 在用户真实交互桌面会话中启动并观察；若 Agent 的运行环境无法显示/操作真实桌面，必须如实停止，并向用户提供最少步骤的人工验证指引，不得重复用非交互会话冒充人工验证。
3. 验证应用窗口真实出现、React UI 已渲染、主要控件可见。
4. 点击 IPC Ping，确认 UI 显示 `pong / win32`。
5. 记录应用版本、ZIP SHA-256、解压目录、EXE 路径、Windows 会话类型、时间、启动结果和截图。
6. 若启动失败，捕获 EXE 退出码、stdout/stderr、Electron 主进程启动阶段日志及 Windows 事件日志；定位根因后修复并重新打包、重新从干净目录验证。
7. 任何 `exit=0` 但无 UI / 无 `APP_READY` 的情形仍视为 FAIL / BLOCKED，不得解释为通过。

### R3-02：Packaged CSP 与安全行为

1. 在 packaged 应用中验证生产 CSP **实际生效**，不能只检查源码常量或自写的 `CSP_INSTALLED` 日志。
2. 依据实际加载协议验证策略实现方式。若 renderer 使用 `file://`，不得假定 HTTP `Content-Security-Policy` 响应头能够生效；应核实合适的页面 meta CSP 或其他有效实现，并通过真实执行/加载负向测试证明阻断行为。
3. 生产 CSP 不得包含开发服务器 origin、`unsafe-eval`、通配符来源或宽松调试例外。
4. packaged 环境中确认 IPC sender 校验、主 frame 限制、origin / 资源路径限制和导航拦截仍然生效。
5. 确认 packaged 版本不启动 CDP 远程调试端口、不暴露测试诊断 IPC、不包含开发模式专用 origin。

### R3-03：Packaged safeStorage 冒烟测试

1. 在真实 packaged 进程中使用 Electron 异步 `safeStorage` API。
2. 仅使用无敏感性的假测试字符串执行加密/解密 round-trip；日志只记录 available / roundtrip 布尔值，不记录明文、密文或密钥。
3. 若平台报告暂不可用，正确返回受控状态，不崩溃、不降级为明文存储。
4. 不接入任何真实模型 Key、用户密码、生产账户或实际凭证。
5. unavailable 分支可使用依赖注入 / Mock 单测验证，不要求人为破坏 Windows 密钥环境。

### R3-04：最终包内容清洁审查

1. 生成最终 ASAR 文件清单和 ZIP 文件清单。
2. 明确排除并验证不存在：`evidence-r*`、`out*`、`UICHECK.flag`、selftest JSONL、调试截图、临时日志、`node_modules/.vite-temp`、`.vite-*` 临时目录、开发脚本、测试数据和 CDP 调试配置。
3. 对主进程中的 CDP hook / `--remote-debugging-port` 等调试能力做源码和打包产物双重检查，确保生产构建中不可启用。
4. 采用明确的打包白名单优先；若继续使用 ignore 规则，必须以最终 ASAR/ZIP 清单验证效果。
5. 不要求把大型 ZIP / Electron 二进制放进 Git 或交给 ChatGPT 上传；记录最终 ZIP 大小、SHA-256、存储路径即可。

### R3-05：Git 最终一致性

在所有 R3 修改及交付文件完成后，执行并归档同一时点命令输出：

```powershell
git branch --show-current
git log -1 --oneline
git status --porcelain
git remote -v
git show --stat --oneline HEAD
```

要求：

- 分支为 `main`；remote 为空，不推送。
- `git status --porcelain` 为空。
- 最终 QA 报告必须明确列出它审查的准确 HEAD。
- 禁止使用 `reset --hard`、强制清理或删除未知文件；如需移除文件，只能处理本轮明确创建且已确认的临时产物。
- 交付包不得包含 `.git`、`node_modules`、Electron 二进制、安装包、用户凭证或无关个人数据。

### R3-06：独立 QA 最终复审

独立 QA 必须由不同 Agent / 不同会话执行，只读审查，不得修改实现文件。最终 QA 报告必须逐项列出 F-01 至 F-13：

| Finding | 必填最终状态 |
|---|---|
| F-01 packaged clean launch | CLOSED / OPEN，附真实桌面证据 |
| F-02 白屏根因证据链 | CLOSED / OPEN，说明原始失败证据与修复后证据关系 |
| F-03 UI → IPC | CLOSED / OPEN |
| F-04 sender 负向运行时测试 | CLOSED / PARTIAL / OPEN，说明 iframe / 子 frame / null frame / 伪造 origin 各自证据类型 |
| F-05 sender 校验实现 | CLOSED / OPEN |
| F-06 CSP | CLOSED / PARTIAL / OPEN，分别注明 dev 与 packaged |
| F-07 preload 暴露面 | CLOSED / OPEN |
| F-08 utilityProcess 退出与竞态 | CLOSED / OPEN |
| F-09 冷/热启动数据 | CLOSED / PARTIAL / OPEN，保留外部指标缺样本说明 |
| F-10 Git / 交付一致性 | CLOSED / OPEN，以最终 HEAD 核对 |
| F-11 Vitest 证据 | CLOSED / OPEN |
| F-12 safeStorage | CLOSED / PARTIAL / OPEN，区分 dev / packaged / unavailable 分支 |
| F-13 证据真实性与文件卫生 | CLOSED / OPEN |

QA 必须明确：哪些是源码静态检查、哪些是运行时测试、哪些由负责人/用户人工观察；不得把其中一种证据写成另一种。

---

## 3. 不要求重复的测试

除 R3 明确列出的项目外，不要求重跑：

- Node 24 / pnpm 安装链路；
- TypeScript 7 类型检查；
- Oxlint；
- Forge/Vite 构建；
- 已完成的文件大小边界交互测试；
- 已完成的 utilityProcess 任务完成与退出测试；
- 已完成的冷/热启动内部样本和内存采样。

这些结果作为原型基线归档。启动和内存数字不作为正式产品性能 SLA，也不据此宣称低配机表现。

---

## 4. 明确禁止事项

1. 不得开始 WP-02 无限画布、WP-03 数据与任务引擎、WP-04 Agent/MCP、WP-05 总体验收。
2. 不得开发正式产品 UI、首页、App 中心或业务功能。
3. 不得接入真实付费模型、MCP Server、生产账户或真实密钥。
4. 不得安装 MSVC、Windows SDK、Visual Studio Build Tools、Rust 或其他大型系统工具，除非另行书面批准。
5. 不得因为 packaged 启动困难而降低验收标准、删除断言或伪造人工验证。
6. 不得为了修复测试而同时大范围重构工程结构；只允许最小必要修复，并记录变更理由。
7. 不得更改 Electron / Forge / Vite / React / TypeScript / pnpm 版本基线，除非发现可复现阻断并提交负责人审批。

---

## 5. 最终放行标准

WP-01 只有在以下条件全部满足后才能申请最终 PASS：

- packaged ZIP 在全新本机目录中真实启动；
- packaged UI 可见且 UI → IPC Ping 成功；
- packaged CSP 有效且生产策略不含开发例外；
- packaged safeStorage 假值 round-trip 成功或提供受控不可用处理证据；
- 最终包不含测试、证据、调试入口和临时产物；
- F-01 至 F-13 有完整最终状态表，无未关闭 P0/P1；
- 独立 QA 审查最终准确 HEAD；
- Git 分支 main、无 remote、工作区干净；
- 最终 Handoff、QA 报告和精简证据包一致。

**WP-01 完成前，WP-02 不放行。**

WP-01 完成后，也不自动进入正式产品开发。下一步由负责人单独裁决是否启动 WP-02，并以独立原型方式进行画布引擎基准测试。

---

## 6. 交付格式（今后统一）

执行 Agent 只提交：

1. `docs/architecture/stage0/handovers/WP01-R3-handoff.md`（2–4 页摘要）
2. `docs/architecture/stage0/handovers/WP01-R3-qa-final.md`（独立 QA finding closure matrix）
3. `docs/architecture/stage0/handovers/wp01-r3-review-bundle.zip`（精简源码、配置、关键测试证据；不含 node_modules、`.git`、Electron 二进制、完整安装包和缓存）

Handoff 必须包含：完成/未完成事项、测试矩阵、准确 Git HEAD、工作区状态、ZIP SHA-256 与大小、证据相对路径、剩余风险、QA 结论。

需要 ChatGPT 复核时，优先上传上述 Handoff 和精简 review bundle；不再粘贴整个 AI 思考过程或完整命令流水。

---

## 7. 当前阶段状态

- P0：通过。
- WP-00：通过。
- WP-01：有条件验收，等待 R3 收尾。
- WP-02～WP-05：未放行。
- Stage 1 正式产品开发：未放行。

**签发：JY-OS 项目负责人 / 总架构师（ChatGPT）**
