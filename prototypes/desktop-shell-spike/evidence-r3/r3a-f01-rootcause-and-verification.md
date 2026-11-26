# R3A F-01 根因定位与解决验证 — RESOLVED

- 日期：2026-11-26
- 结论：**F-01 已解决（RESOLVED/CLOSED）** — packaged ZIP 在真实交互桌面会话成功启动，UI/IPC/CSP/sender/safeStorage 全部实测通过。此前 exit=0 的"失败"根因为**宿主自动化环境变量污染**，非应用缺陷。

## 1. 根因（[环境实测] 决定性证据）

宿主 WorkBuddy bash/PowerShell 会话全局注入两个环境变量，被 packaged exe 继承：

```text
ELECTRON_RUN_AS_NODE=1
NODE_OPTIONS=--require="D:/RJ/WorkBuddy/.../node-language-shim.cjs"
```

影响：
1. `ELECTRON_RUN_AS_NODE=1` → Electron 二进制退化为纯 Node 模式，GUI 永不初始化，主模块 `require('electron')` 失败 → 静默 exit=0、无窗口、无 APP_READY。
2. `NODE_OPTIONS` → packaged app 启动时被 Electron 拒绝（"Most NODE_OPTIONs are not supported in packaged apps"）。

决定性实验：
- `./JYOS-Desktop-Spike.exe --version` 在污染 env 下输出 `v24.22.3`（Node 版本）→ 证明处于 Node 模式。
- `unset ELECTRON_RUN_AS_NODE` + 清 `NODE_OPTIONS` 后，同一 exe 输出 Electron 启动日志 `[WP01] startup-process-start`、GUI 窗口出现。

**这是验证环境的变量污染，不是产品/原型缺陷。** dev 模式（forge start）能启动，是因为 Electron CLI 启动路径对这些变量处理不同。

## 2. 诊断过程（最小诊断日志，已从正式包移除）

- 加临时 `__diag()` 写文件插桩（模块顶层/whenReady/各阶段），构建 `out-r3adiag` 诊断专用包。
- 结果：诊断日志文件**完全未创建** → 证明主模块未执行 → 定位到模块加载前的 Electron 启动层。
- 进一步 `--version` 对比确认 Node 模式 → 定位到环境变量。
- 诊断日志代码已**全部移除**（`grep -rn "__diag\|jyos-boot-diag" src/ vite.*.config.ts` 为 0）；正式包产物 grep 也为 0。

## 3. 过程中修复的真实应用缺陷（[运行时] 发现 → [源码] 修复 → [运行时] 验证）

**packaged sender origin 校验缺陷**：首次清理 env 启动后，日志出现
`IPC sender rejected origin=null url=file:///.../app.asar/.vite/renderer/main_window/index.html`，
`UI_READY_ACK accepted:false`。

根因：`isOwnFileUrl` 比较时，file:// URL 的 pathname 为 `/C:/...`（带前导斜杠），而 `path.join(__dirname)` 为 `C:/...`（无前导斜杠），字符串不相等 → 合法主 frame 被拒。

修复：`src/main/main.ts` isOwnFileUrl 归一化时剥离 Windows 盘符前的单个前导斜杠（仍是绝对路径严格相等，未降低安全性）。

验证：重建后正式包日志 `UI_READY_ACK accepted:true`、`APP_UI_READY ok=true`。

## 4. 最终验证结果（正式包 + 独立测试包）

### 4.1 正式包（最终 SHA `995967776db62828b475122d6f38dd833d20cb9bd612100f6de464c034d7847e`，161,078,523 B）

> QA-F13 后重建：加入 `/node_modules/.vitest-cache` 与 `/node_modules/.vite/vitest` ignore，排除 Vitest 测试缓存；此前候选 SHA `6c39072d…775fe`、`1acd3c7b…be671` 已 superseded。

从 ZIP 解压到全新目录 `C:\Temp\jyos-r3a-prod-run\`，清理 env 后启动：
- GUI 窗口出现：`JY-OS WP-01 Desktop Shell Spike`（Session 2，HasWindow=True）
- 4 个进程，`APP_UI_READY ok=true elapsed_ms=707`，`did-finish-load 709ms`
- `netstat :9333` → **无监听**（生产 CDP 禁用）
- 产物无测试 IPC：main.cjs `safe-storage-test`=0，preload.cjs `safeStorageTest`=0
- 无诊断日志残留：0

### 4.2 独立测试包（`JYOS_TEST_BUILD=1`，从 ZIP 解压到 `C:\Temp\jyos-r3a-test-run\`）

CDP 运行时全套（`evidence-r3/r3a-packaged-runtime.jsonl`、`r3a-csp-negative.jsonl`、`r3a-sender-negative.jsonl`、`r3a-packaged-ui.png`）：

| 测试 | 结果 |
|---|---|
| React mount | PASS（rootLen=673，file:// asar 加载） |
| UI→IPC Ping（真实按钮点击） | PASS（`IPC Ping: pong / win32`） |
| CSP meta 内容 | PASS（严格策略，无 unsafe-eval/dev origin/frame-ancestors） |
| CSP 内联脚本负向阻断 | PASS（inline script 被阻断；同源 bundle 正常 → script-src 'self' 生效） |
| CDP eval 直测 | 不作为 CSP 判据（CDP Runtime.evaluate 绕过 CSP，设计如此），已改用内联脚本负向测试 |
| sender 子 frame | PASS（子 frame 无 spike API） |
| sender about:blank | PASS（无 API） |
| 外部导航拦截 | PASS（location.href 改 https 被 will-navigate 拦截，URL 不变） |
| safeStorage round-trip | PASS（`{available:true,roundtrip:true}`，假值，不记明文） |
| safeStorage unavailable 分支 | PASS（Vitest mock 单测 3 项，受控返回不崩溃不降级明文） |
| API 面（测试包） | 7 个方法含 safeStorageTest；正式包不含（编译期排除） |

## 5. frame-ancestors 与 CSP meta 有效性（R3A 专项）

- **frame-ancestors 在 meta CSP 中无效**（规范：仅 HTTP 响应头生效）。已**从生产 CSP meta 中移除**，避免虚假防线。
- 不同层面的风险缓解：main 进程 `will-navigate` + `will-frame-navigate` allowlist 在运行时拦截**本应用发起的**非允许导航/frame（实测外部导航被拦截 PASS）。注意 `frame-ancestors` 防护的是"本页被外部嵌入（点击劫持）"，与导航拦截不是同一威胁轴；本应用以 file:// 加载、`webSecurity:true`、严格 CSP 与导航白名单，点击劫持风险低，但不应表述为"等价替代"。
- CSP meta 位置：`vite.renderer.config.ts` 的 `apply:'build'` 插件在 `<head>` 起始处注入（早于任何 script），确保生效；实测内联脚本被阻断证明其生效。

## 6. 测试入口隔离

- safeStorageTest：编译期常量 `__WP01_TEST_HOOKS__`（`JYOS_TEST_BUILD=1`）控制，正式包不暴露 IPC handler 也不暴露 preload 方法（产物 grep=0）；仅独立测试包含。
- CDP hook：正式 packaged 永不启用（测试构建例外）；正式包 netstat 无 9333。
- 最小诊断日志：已全部移除，正式包无残留。
