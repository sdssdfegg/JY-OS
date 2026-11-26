# WP-01-R3A 交付总文件（Handoff）

- 工作包：WP-01-R3A（packaged 启动根因定位 + 剩余验收证据闭环）
- 授权：项目负责人 ChatGPT；执行日期 2026-11-26；原型仍在 `prototypes/desktop-shell-spike/`（非产品代码）
- **结论：F-01 RESOLVED；packaged 应用真实启动，UI/IPC/CSP/sender/safeStorage 全套验证通过；独立 QA 判定无未关闭 P0，可进入 WP-01 最终 PASS（F-04 PARTIAL 为证据类型限制，需负责人对口径作最终裁决）。未开始 WP-02～WP-05，未开发产品功能。**

## 第一部分：Git 最终状态核验

```text
branch:  main
HEAD:    1ff985d docs(wp01-r3a): 交付 handoff、独立QA最终报告与精简证据包
status:  clean（git status --porcelain 空）
remote:  (none)
git log -4 --oneline:
  1ff985d docs(wp01-r3a): 交付 handoff、独立QA最终报告与精简证据包
  2144bd7 fix(wp01-r3a): QA整改-排除Vitest缓存、补充IPC运行时负向与正式包启动证据
  550e469 fix(wp01-r3a): 修复packaged启动根因(宿主env)、sender路径校验与CSP元指令
  3b73a42 docs(wp01-r3): 同步最终 HEAD 说明与审查包
```

三个历史提交的含义：
- `187fa5b`（R3 实现提交）：生产 meta CSP、CDP 生产禁用、包清洁 ignore、packaged 启动 BLOCKED 证据。
- `5a60962`（R3 文档提交）：归档 R3-05 Git 一致性命令输出。
- `3b73a42`（R3 交付提交）：同步 handoff 的 HEAD 说明与 review-bundle.zip。它们是同一 R3 收尾过程中的三个连续提交，非仓库异常。

`187fa5b` → 最终 HEAD 变更分类：
- **文档/证据（非代码）**：`WP01-R3-handoff.md`、`WP01-R3-qa-final.md`、`wp01-r3-review-bundle.zip`、evidence-r3 下 r3-01/r3-04/r3-05（R3 阶段）。
- **打包规则**：`forge.config.ts` outDir 更名 + 最终增加 Vitest 缓存 ignore。
- **R3A 源码/配置**（本轮新增）：`main.ts`（sender file URL 路径归一化、测试 IPC 编译期开关、CDP 测试构建条件）、`preload.ts`/`contracts.ts`（safeStorageTest 改为仅测试构建）、`vite.main/preload/renderer.config.ts`（编译期开关 + CSP meta 指令修正）、`contracts.test.ts`（safeStorage 三分支单测）、`scripts/r3a-*.mjs`（验证脚本）。

不使用 `reset --hard`，未清理任何未知文件；仅删除本轮自建的空证据文件与临时依赖副本。

## 第二部分：F-01 根因定位（RESOLVED）

**根因**：宿主自动化环境全局注入 `ELECTRON_RUN_AS_NODE=1` 与 `NODE_OPTIONS=--require=...node-language-shim.cjs`，被 packaged exe 继承——前者使 Electron 退化为 Node 模式（GUI 永不启动、`require('electron')` 失败、静默 exit=0），后者被 packaged app 拒绝。**非应用缺陷**。QA 独立复测到同样变量交叉印证。

**决定性实验**：污染 env 下 `exe --version` 输出 `v24.22.3`（Node 版本）；清理后输出 Electron 启动日志 `[WP01] startup-process-start` 且窗口出现。

**诊断方法**：临时最小日志 `__diag()` 写文件插桩（模块顶层/whenReady/各阶段），构建独立诊断包；日志文件完全未创建 → 定位到模块加载前 → 追溯到环境变量。诊断代码已全部移除（源码与产物 grep=0）。

**过程中修复的真实缺陷**：packaged 下 `isOwnFileUrl` 因 file:// pathname 前导斜杠差异拒绝合法主 frame（`UI_READY_ACK accepted:false`）→ 归一化剥离盘符前导斜杠（仍绝对路径严格相等，未降低安全）→ 重建后 `accepted:true`。

**最终包**：SHA-256 `995967776db62828b475122d6f38dd833d20cb9bd612100f6de464c034d7847e`，161,078,523 B，位于 `prototypes/desktop-shell-spike/out-r3a-final/`（不入 Git）。从 ZIP 解压到全新 NTFS 目录 `C:\Temp\jyos-r3a-prod-final\`，清理 env 后真实启动：窗口 `JY-OS WP-01 Desktop Shell Spike`、4 进程、`APP_UI_READY ok=true 747ms`、`UI_READY_ACK accepted:true`、CDP 9333 无监听。证据：`evidence-r3/r3a-f01-rootcause-and-verification.md`、`r3a-production-boot.txt`。

## 第三部分：剩余安全验收（运行时，独立测试包）

按裁决"测试入口不随正式包发布"要求，构建 `JYOS_TEST_BUILD=1` 独立测试包（含 CDP + safeStorageTest），正式包不含。证据 `evidence-r3/r3a-*.jsonl`：

| 测试 | 结果 |
|---|---|
| packaged UI → IPC Ping（真实按钮） | PASS `pong / win32`（截图 `r3a-packaged-ui.png`） |
| 生产 CSP meta 内容 | PASS（无 unsafe-eval/dev origin/frame-ancestors） |
| CSP 内联脚本负向阻断 | PASS（内联脚本被阻断；同源 bundle 正常 → script-src 'self' 生效） |
| CDP eval 直测 | 无效判据（CDP Runtime.evaluate 绕过 CSP），已改内联脚本负向 |
| sender 子 frame / about:blank / data: | PASS（无自身 IPC 句柄）；同源 iframe 借父 API 得 pong 属预期（IPC 由父 frame 发起，senderFrame=主frame），非绕过 |
| 外部导航拦截 | PASS（will-navigate 拦截，URL 不变） |
| safeStorage round-trip（测试包） | PASS `{available:true,roundtrip:true}` |
| safeStorage unavailable/error 分支 | PASS（Vitest mock 单测 3 项，受控不崩溃不降级明文） |
| CDP 端口 / 正式包测试 IPC / 诊断日志 | 正式包 netstat 9333 NONE；产物测试 IPC grep 0；诊断日志 0 |

**CSP meta 专项**：frame-ancestors 在 meta 中无效，已从生产 meta 移除；导航拦截提供不同层面的风险缓解（非等价替代，doc 已更正措辞）；meta 在 `<head>` 起始早于 script（产物验证）。正式包 preload 不暴露 safeStorageTest（编译期排除）。

## 第四部分：独立 QA

独立 Agent/会话、只读、三轮复审，审查最终 HEAD `2144bd7`（QA 报告 `WP01-R3A-qa-final.md`）：F-01 CLOSED、F-13 CLOSED、F-04 PARTIAL（证据类型限制，非安全缺口），其余 F-02/03/05/06/07/08/09/10/11/12 CLOSED。**无未关闭 P0。**

## 交付物

1. `docs/architecture/stage0/handovers/WP01-R3A-handoff.md`（本文件）
2. `docs/architecture/stage0/handovers/WP01-R3A-qa-final.md`
3. `docs/architecture/stage0/handovers/wp01-r3a-review-bundle.zip`（精简源码/配置/关键证据，不含 node_modules/.git/Electron 二进制/完整 out 目录）

## 剩余风险与明确声明

- **F-04 PARTIAL**：null frame / 伪造 origin 的 IPC 层拒绝仅静态源码，无运行时 rejected 观察；QA 判定非安全缺口、属裁决允许最终状态，请负责人对"无未关闭 P0/P1"口径作最终裁决。
- 人工桌面双击（带任务栏/时钟截图）未做；当前证据为自动化在 Session2 真实 GUI 会话的启动+截图，QA 认定足以闭环 F-01。
- 未开始 WP-02～WP-05；未开发产品功能；未接真实模型/密钥/生产账户；未设置 remote/推送；未使用 reset --hard；未伪造任何证据。
- ZIP SHA/大小已记录，不含入 Git；`git status --porcelain` 最终为空。
