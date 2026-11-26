# WP-01-R3A 独立 AI QA 最终报告（F-01～F-13 关闭矩阵）

- 审查员：**独立 AI QA Agent**（与实现 Agent 不同 Agent / 独立会话）
- 审查日期：2026-11-26
- **审查的准确 HEAD：`2144bd74b3d2efbff4b1d177649e9bc8d12028bc`**（branch=main、status 干净、remote 空）
- 审查方式：只读，未修改任何文件；独立复算 ZIP SHA、从 ZIP 内直接提取 ASAR、复测宿主 env、逐行核对证据
- 证据类型四类严格区分：**[静态源码] / [打包产物] / [运行时] / [人工桌面]**。本轮 **[人工桌面] 未发生**。

## 总体结论

**无未关闭 P0。F-01 已由自动化运行时证据闭环（RESOLVED/CLOSED）；F-13 整改后 CLOSED；F-04 为 PARTIAL（证据类型限制，非安全缺口）。** 按裁决 v0.4:110，PARTIAL 是 F-04 允许的最终状态，新增运行时证据已排除真实绕过风险；QA 判定可进入 WP-01 最终 PASS，但须在 handoff 明确记录 F-04 PARTIAL 残余，并由负责人对"无未关闭 P0/P1"的口径作最终裁决。**WP-02～WP-05 仍不放行。**

## 1. F-01～F-13 最终状态表

| Finding | 最终状态 | 证据类型 | 关键证据 | 理由 |
|---|---|---|---|---|
| **F-01 packaged 启动** | **CLOSED / RESOLVED** | [运行时]+[打包产物]；[人工桌面]未发生 | `evidence-r3/r3a-f01-rootcause-and-verification.md`、`r3a-packaged-runtime.jsonl`、`r3a-packaged-ui.png`、`r3a-production-boot.txt` | 根因=宿主 env 污染（`ELECTRON_RUN_AS_NODE=1`+`NODE_OPTIONS`），QA 独立复测到同样变量交叉印证；清理后 packaged（正式包+测试包）在 Session2 真实 GUI 启动、React mount、真实按钮 IPC `pong/win32`、截图。无需人工桌面确认即可闭环。 |
| **F-02 白屏根因证据链** | **CLOSED** | [运行时]+[静态源码] | `r2-01-rootcause.md`、`r2-01-diagnosis.jsonl`、`main.ts` preload 路径修复 | 因果链与修复一致，覆盖/命名误导诚实披露。 |
| **F-03 UI→IPC** | **CLOSED** | [运行时] | `r2-01-ui-roundtrip.jsonl`、`r3a-packaged-runtime.jsonl` | dev + packaged 均 PASS（DOM click 触发真实 handler 全链路）。 |
| **F-04 sender 负向运行时** | **PARTIAL（非安全缺口）** | [运行时]+[静态源码] | `r3a-sender-negative.jsonl`、`r3a-csp-negative.jsonl`、`r3a-ipc-negative.jsonl`、`main.ts:100-119` | 子 frame/about:blank/data: 无 IPC 句柄、外跳被拦截、同源 iframe 借父 API 得 pong（IPC 仍由父 frame 发起，senderFrame=主frame，正确放行，非绕过）。**但** null senderFrame 与伪造 origin 的 IPC 层拒绝分支仍只有静态源码，无运行时 invoke 观察到 rejected。证据类型限制，非安全缺陷。 |
| **F-05 sender 校验实现** | **CLOSED** | [静态源码] | `main.ts:80-94,100-119,213-228` | isOwnFileUrl 归一化修复（绝对路径严格相等，未放宽安全）；allowedOrigins/webContents/main-frame 校验完整。 |
| **F-06 CSP** | **CLOSED** | [运行时]+[打包产物]+[静态源码] | `r2-02-security-negative.jsonl`、`r3a-packaged-runtime.jsonl:5`、`r3a-csp-negative.jsonl`、`vite.renderer.config.ts` | dev header CSP + packaged meta CSP 均验证；内联脚本被阻断、同源 bundle 正常 → script-src 'self' 实际生效；meta 在 head 起始早于 script；frame-ancestors 已从 meta 移除（规范无效）。注：CDP eval 直测 pass:false 是因 CDP Runtime.evaluate 绕过 CSP，为无效测试，已改用内联脚本负向。 |
| **F-07 preload 暴露面** | **CLOSED** | [静态源码]+[打包产物] | `preload.ts:12-30`、`vite.preload.config.ts` | 7 个最小方法；safeStorageTest 编译期排除（正式包产物 0、测试包 1），无 ipcRenderer/Node 泄漏。 |
| **F-08 utilityProcess 退出/竞态** | **CLOSED** | [运行时]+[静态源码] | `r2-08-utility-exit.jsonl`、`main.ts` | T9/T10 exitCode=0/exitObserved=true；finish 竞态消除。 |
| **F-09 冷/热启动** | **CLOSED（接受 PARTIAL 标注）** | [运行时] | `r2-04-timing-runs.jsonl`、`r2-04-startup-stats.json` | cold×3/warm×3 齐全，外部端到端缺样本按裁决不重开。 |
| **F-10 Git/交付一致性** | **CLOSED** | [运行时] git 命令 | QA 本轮 git 输出、`r3-05-git-final.txt`（历史快照） | 以最终 HEAD 2144bd7 核对：main、clean、无 remote。 |
| **F-11 Vitest** | **CLOSED** | [运行时] | `r3a-vitest.txt` | 5 tests passed（含 3 个 safeStorage 分支），exit 0。 |
| **F-12 safeStorage** | **CLOSED** | [运行时]+[静态源码] | `r2-02-ipc-negative-safeStorage.jsonl`、`r3a-packaged-runtime.jsonl:8`、`contracts.test.ts:28-60`、`r3a-vitest.txt` | dev roundtrip、packaged 测试包 roundtrip、unavailable/error mock 单测三项齐备；fake 值不记明文密文。 |
| **F-13 证据真实性与文件卫生** | **CLOSED** | [打包产物]+[静态源码]+[运行时] | `forge.config.ts:36-37`、`r3a-f01...md`、`r3-01/r3-04` Superseded 标注 | 初版发现 Vitest 缓存泄漏（R3A 回归）已修复：ignore 增加两条规则、重建包 SHA `995967776db6…d7847e` 复算一致、QA 从 ZIP 内提取 ASAR 核对 vitest 匹配 0；历史报告加 Superseded 标注矛盾消除；全部证据文件非空。 |

## 2. R3A 专项安全审查（QA 结论）

1. **frame-ancestors meta 无效**：处理正确——从生产 meta 移除（`vite.renderer.config.ts`），产物 HTML 确认无该指令。`main.ts` prodCsp 中的 frame-ancestors 位于 HTTP header（正确位置），file:// 下冗余无害。导航拦截与 frame-ancestors 是**不同威胁轴**，文档已改为"不同层面风险缓解"（非等价替代）。
2. **CSP meta 注入位置**：PASS——`<meta http-equiv=Content-Security-Policy>` 在 `<head>` 起始、`<script>` 之前由 `apply:'build'` 插件注入；内联脚本阻断实测证明生效。
3. **正式包 preload 不暴露测试 IPC**：PASS——正式 main.cjs/preload.cjs 的 `safeStorageTest`/`safe-storage-test`/`__WP01_TEST_HOOKS__` grep 均 0；测试包为 1。测试包与正式包仅编译期测试钩子不同。
4. **正式包无 CDP 端口**：静态/产物 PASS + 运行时 `r3a-production-boot.txt` 记录 netstat 9333 NONE；正式 main.cjs 的 CDP 分支 DCE 为 `!app.isPackaged` only。
5. **诊断日志移除**：PASS——源码、配置、打包产物 grep `__diag`/`jyos-boot-diag` 均 0。
6. **测试入口隔离**：功能层干净；Vitest 缓存泄漏已修复。

## 3. 未关闭项与残余

- **P0：无。**
- **F-04 PARTIAL**（证据类型限制：null frame/伪造 origin 的 IPC 层拒绝仅静态源码；非安全缺口）。QA 判定按裁决 v0.4:110 属允许最终状态，建议在 handoff 明确记录；若治理方采取零 PARTIAL 严格口径，需负责人书面接受或补运行时负向。

## 4. QA 独立声明

三轮复审均由与实现 Agent 不同的 Agent / 独立会话执行，只读、未修改任何实现或证据文件。结论基于 HEAD `2144bd7` 的实际 git 命令输出，以及对源码、证据日志、CJS 产物、独立提取 ASAR/ZIP 的逐项核对。四类证据严格区分：未把文档转述当原始日志、未把 CDP 视口截图当人工桌面观察、未把静态源码当运行时负向、未因实现方声称完成而放宽标准。已复算 ZIP SHA、复测宿主 env、独立核对正式/测试包产物差异，并发现且报告实现方未自报的 Vitest 缓存回归。未发现直接改写 JSON 的硬伪造。
