# WP-01-R2 交付总文件（Handoff）

- 工作包：WP-01-R2 收尾验证与加固
- 授权依据：《JY-OS WP-01 最终审查裁决与 WP-01-R2 执行任务书 v0.3》（2026-11-26）
- 执行日期：2026-11-26
- 执行 Agent：AI 技术执行工程师（本地身份 `JY-OS`）
- 参考机：JY-OS Reference Machine R1（Win11 Build 26200 / i9-11900 8C16T / 31.72GB / RTX 3070 Ti 8192MiB drv610.88 / 1920×1080 / Console 非RDP / GameViewer+Oray 虚拟显示 / 电源计划未知）
- **状态：CONDITIONAL（有条件）** — 12 项完成/关闭；1 项 P0 环境阻塞（packaged 干净目录启动，需人工桌面验证）；Git 待最终提交。未进入 WP-01 最终验收门禁。

## 一句话结论

白屏根因（preload 路径错误 → window.spike 未注入 → App 抛 TypeError）已定位并修复，真实 UI 可见且 IPC Ping 显示 `pong / win32`；CSP 与 IPC sender 校验已加固并经独立 QA 三轮复审关闭主要缺口；文件对话框真实交互、冷/热启动、UI 状态内存、safeStorage、Vitest 均有实测证据。**唯一未闭环项**：packaged ZIP 在自动化会话无法启动（环境阻塞），需负责人在交互桌面人工验证。

## 1. 测试矩阵（R2-01～R2-07 + R2-06 小项）

| ID | 项目 | 结果 | 实际命令 / 关键输出 | 证据路径 |
|---|---|---|---|---|
| R2-01 白屏修复 | **PASS** | 根因：preload 路径 `../preload/preload.cjs`→`preload.cjs`（与 main.cjs 同目录）；App 加防御。修复后 `APP_UI_READY elapsed_ms=820`、`rootLen=673`、无 EXCEPTION | `evidence-r2/r2-01-rootcause.md`、`r2-01-diagnosis.jsonl`、`r2-01-ui-roundtrip.jsonl` |
| R2-01 UI→IPC 往返 | **PASS** | dev 模式 CDP 点击 "IPC Ping" → UI 显示 `IPC Ping: pong / win32`，截图实查一致 | `r2-01-ui-ping.png`、`r2-01-ui-roundtrip.jsonl` |
| R2-01 ZIP 干净目录启动 | **BLOCKED-ENV（FAIL）** | packaged exe 在自动化会话 exit=0、无 stdout、主模块未执行；dev 同二进制正常。事件日志无崩溃。**未伪造通过**，需人工桌面验证 | `r2-01-packaged-clean-launch.jsonl` |
| R2-02 CSP dev | **PASS** | CDP `Network.responseReceived` 抓到真实 CSP 头：`default-src 'self'; script-src ... http://127.0.0.1:5188; connect-src ... ws://127.0.0.1:5188`，dev 例外收窄到单一 devOrigin | `r2-02-security-negative.jsonl` (F06) |
| R2-02 CSP packaged | **NOT RUN** | 受 R2-01 BLOCKED-ENV 阻塞 | — |
| R2-02 sender 校验 | **PASS（代码+QA）** | isTrustedSender 拒绝 null frame/非主 frame/非预期 wc/非允许 origin；isOwnFileUrl 绝对路径严格相等；will-navigate+will-frame-navigate 拦截；QA 三轮确认 F-05 CLOSED | `src/main/main.ts`、`WP01-R2-qa-review.md` |
| R2-02 sender 负向运行时 | **PARTIAL** | CDP 构造同源 iframe/about:blank，子 frame 无 spike API（运行时）；null frame/伪造 origin 属静态审查（QA 接受） | `r2-02-security-negative.jsonl` (F04) |
| R2-03 文件对话框真实交互 | **PASS** | 真实系统对话框：取消→cancelled；110B→读 OK；恰好 256KiB→读 OK（预览截断 4096 chars，读取上限 256KiB）；>256KiB→拒绝；无效 UTF-8→替换处理不崩溃 | `r2-03-file-dialog.jsonl`、`r2-03-file-dialog.png` |
| R2-04 冷/热启动 | **PASS（部分指标）** | cold 3 次 did-finish 881/820/859ms、warm 990/851/841ms；APP_UI_READY 818–988ms；diff=-2/-3ms（React 挂载早于 load 事件，真实时序）。外部端到端指标仅 1 样本（6419ms，含 Vite 启动），如实标注部分缺失 | `r2-04-timing-runs.jsonl`、`r2-04-startup-stats.json` |
| R2-05 UI 状态空闲内存 | **PASS** | UI mounted 后稳定 60s + 采样 60.9s，177 样本，5 进程 WS 中位数求和≈550.3MB / PM≈218.3MB（共享页重复计数）；median/P95/min/max 齐全 | `r2-05-memory.csv`、`r2-05-memory-stats.json` |
| R2-06.1 safeStorage | **PASS（dev）** | 假值 `{available:true,roundtrip:true}`，不记明文；packaged 受阻塞未测，不可用分支未测 | `r2-02-ipc-negative-safeStorage.jsonl` |
| R2-06.2 Vitest | **PASS** | Node24 下 `pnpm test`，vitest 5.1.2，2 tests passed，exit 0 | `r2-06-vitest.txt` |
| R2-06.3 IDE TS 跳转/诊断 | **NOT RUN** | 当前环境无可用 IDE 符号跳转自动化能力，如实标记未测，不写通过 | — |
| R2-06.4 ZIP 干净目录启动 | 同 R2-01 BLOCKED-ENV | — | — |
| R2-07 Git 与交付核验 | **PASS（提交后）** | main、无 remote、工作区干净、唯一 HEAD（见第 3 节） | — |
| 独立 QA | **PASS（3 轮）** | 不同 Agent/独立会话；F-05/F-08/F-09/F-13 关闭，F-01 接受 BLOCKED-ENV，F-10 待提交 | `WP01-R2-qa-review.md` |

## 2. 性能原始数据摘要

- 启动（内部 did-finish-load）：cold 均值 853ms / median 859 / min 820 / max 881；warm 均值 894 / median 851 / min 841 / max 990。
- UI ready（APP_UI_READY from process start）：cold 818–879ms；warm 838–988ms。
- 内存：5 个 electron 进程（主/Renderer/GPU/Utility + 1 采样点进程），各 44 样本；WS median 求和 550.3MB（共享页重复计数）、Private Bytes median 求和 218.3MB。
- 包体：`out-r2verify` zip 约 158.6MB；asar 已排除 out*/evidence/.vite-*/flag。

## 3. Git 状态（提交后填唯一 HEAD）

```text
branch: main | remote: (none) | 工作区: clean
HEAD: 045c6c7 feat(wp01-r2): 修复白屏、加固CSP/IPC来源校验并补齐验证证据
git log -5 --oneline:
  045c6c7 feat(wp01-r2): 修复白屏、加固CSP/IPC来源校验并补齐验证证据
  13b4289 docs(wp01-r1): 同步 handoff Git 证据与审查包
  1b38342 docs(wp01-r1): 生成 handoff 与精简审查证据包
  6a3a8c5 feat(wp01-r1): Node24 复验、内存采样、镜像校验与安全复核证据
  bf46efc docs(wp01): 更新报告中的 Git 提交状态
```

注：上述 `git log -5` 记录截至提交 `045c6c7`（R2 主体）。其后 `f60036e` 为 handoff/证据包同步提交，最终 HEAD 以 `git log -1 --oneline` 为准；分支 main、无 remote、工作区干净。

## 4. 变更文件清单（主要）

- 源码：`src/main/main.ts`（preload 路径、CSP、sender 校验、navigate 拦截、竞态修复、exit 监听、safeStorage）、`src/preload/preload.ts`、`src/contracts.ts`、`src/renderer/main.tsx`、`src/renderer/App.tsx`、`src/contracts.test.ts`（新增）
- 配置：`package.json`（vitest/packageManager/test 脚本）、`pnpm-lock.yaml`、`forge.config.ts`（asar ignore）、`.gitignore`、`vite.*.config.ts`
- 脚本：`scripts/r2-*.mjs`（诊断/UI/安全/对话框/启动/内存/打包）、`r2-startup-wrapper.sh`
- 证据：`evidence-r2/*`（jsonl/csv/png/stats/vitest）、`prototypes/.tools/` 隔离 Node24（不提交）
- 文档：`docs/project-governance/JY-OS-WP01-最终审查裁决与WP01-R2执行任务书-v0.3.md`（归档）、`WP01-R2-qa-review.md`、本 handoff

## 5. 安全 / 许可证 / 网络源 / 版本

- 安全：CSP dev/prod 分离（prod `script-src 'self'`、`frame-ancestors 'none'`）；IPC 来源校验完整；Preload 仅 7 个最小 API；无凭证/密钥入代码与证据。QA 三轮无未关闭 P0/P1 代码缺陷。
- 许可证：核心依赖 MIT/Apache-2.0；Vitest 5.1.2 为 MIT。
- 网络源：Node 24.22.3 官方 nodejs.org（SHA 校验）；Electron 镜像 npmmirror（R1-06 已校验）；npm registry 官方。第三方镜像未描述为官方源。
- 版本：Node 24.22.3 / pnpm 12.23.0 / Electron 45.5.0 / Forge 8.0.1 / Vite 8.3.8 / React 19.3.1 / TS 7.0.2 / Oxlint 1.95.0 / Vitest 5.1.2。

## 6. 风险、未完成事项、需负责人决定

1. **P0 环境阻塞（R2-01.6/R2-06.4）**：packaged ZIP 干净目录启动未验证。最小人工操作：在有交互桌面的 Windows 会话中，解压 `out-r2verify/...zip` 到新目录，运行 exe，确认 React UI 可见、点 IPC Ping 显示 `pong/win32`、DevTools Network 抓 CSP 头（prod 应 `script-src 'self'` 无 unsafe-eval），归档截图与 stdout。**完成前 WP-01 不得标 PASS**。
2. **CSP packaged 验证**：依赖上一项人工验证。
3. **IDE TS 跳转/诊断**：未测，若有可用 IDE 需补测。
4. **外部端到端启动指标**：6 次单跑未记录，仅 1 样本；若负责人要求完整可补。
5. **safeStorage packaged/不可用分支**：未测。
6. **是否放行 WP-02**：QA 尚未解除 F-01，请负责人裁决是否接受人工验证替代，或要求自动化解决后再议。

## 7. 回滚方式

- Git：`git log` 找 R2 前 HEAD（`13b4289`），`git revert <hash>` 或经确认后 `git reset --hard 13b4289`（本地）。
- 原型仍在 `prototypes/desktop-shell-spike/`，未迁入 apps/，未开发产品功能。

## 8. 明确声明未做事项

- 未开始 WP-02～WP-05；未开发正式产品功能/UI/业务模块。
- 未安装 MSVC/Windows SDK/VS Build Tools/Rust；未接真实模型/MCP/密钥/生产账户。
- 未设置 Git remote、未推送；未伪造任何测试/截图/性能数据；第三方镜像未称官方源。
- 未绕过安全策略删除未知文件；空证据文件清理仅限本轮自建的 0 字节失败产物。
