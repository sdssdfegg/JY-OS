# WP-01-R3 独立 AI QA 最终复审报告（F-01～F-13 关闭矩阵）

- 审查员：**独立 AI QA Agent**（与实现 Agent 不同 Agent / 独立会话）
- 审查日期：2026-11-26
- **审查的准确 HEAD：`187fa5b007aa73a9307c256169fb45d2592ed032`**
- 审查时 git：`branch=main`、`status --porcelain=空`、`remote -v=空`
- 审查方式：只读，未修改任何文件；含源码静态检查、打包产物（ASAR/ZIP）独立提取核对、证据日志核对
- **总体结论：不可进入 WP-01 最终 PASS；WP-02～WP-05 不放行。** 未关闭 P0 1 项（F-01），P1 3 项，P2 1 项。

> 证据类型约定：**[静态源码]**=直接读 .ts/.config；**[静态产物]**=独立提取 ASAR/ZIP 内文件核对（非运行）；**[运行时-日志]**=自动化证据 jsonl/txt（QA 核对日志，未重跑）；**[人工]**=需负责人/用户真实桌面亲自观察（本轮未发生）；**[环境实测]**=自动化采集的会话事实。

## 1. F-01 ～ F-13 最终状态表

| Finding | 状态 | 证据类型 | 证据路径 | 理由 |
|---|---|---|---|---|
| F-01 packaged clean launch | **OPEN / BLOCKED（P0）** | [运行时-日志] exit=0/无窗口/无 APP_READY；[环境实测] 非会话问题；[人工]**未执行** | `evidence-r3/r3-01-packaged-launch-blocked.md:26-37` | 6 种启动路径均 exit=0、无 UI、无 APP_READY；裁决 §R3-01.7 视为 FAIL/BLOCKED。Agent 如实停止并给人工步骤，**无伪造通过**，但人工验证未闭环。 |
| F-02 白屏根因证据链 | **CLOSED** | [运行时-日志]修复后；[文本转述]修复前；[静态源码]diff；[人工]原始截图 | `evidence-r2/r2-01-rootcause.md:6-41`、`evidence-r2/r2-01-diagnosis.jsonl:4,11` | 因果链与修复 diff 一致；jsonl 覆盖与截图命名误导均诚实披露；修复前 stdout 为逐字转述（弱证据但无伪造）。 |
| F-03 UI→IPC | **CLOSED** | [运行时-日志]+截图 | `evidence-r2/r2-01-ui-roundtrip.jsonl:1-7`、`r2-01-ui-ping.png` | dev 模式 APP_UI_READY→React mounted(673)→点击→`pong / win32`，截图一致。 |
| F-04 sender 负向运行时 | **PARTIAL（P1）** | [运行时-日志] iframe/about:blank 无 API；[静态源码] null frame/伪造 origin | `evidence-r2/r2-02-security-negative.jsonl:2-4`、`src/main/main.ts:87-106` | 子 frame 无 API 是运行时探针；null senderFrame 与伪造 origin 仅静态拒绝逻辑，无运行时负向 IPC 观察 rejected 响应。 |
| F-05 sender 校验实现 | **CLOSED** | [静态源码] | `src/main/main.ts:60-69,74-81,87-106,202-220` | allowedOrigins 按 isPackaged 分支、isOwnFileUrl 绝对路径严格相等、webContents id 必选、null/非主 frame 拒绝、will-navigate+will-frame-navigate 双拦截、https 走 shell.openExternal。 |
| F-06 CSP | **PARTIAL（P1）**：dev CLOSED / packaged 静态 PASS、运行时 **NOT RUN** | [运行时-日志] dev header；[静态产物] packaged meta | `evidence-r2/r2-02-security-negative.jsonl:1`、`vite.renderer.config.ts:10-32`、`evidence-r3/r3-04-package-cleanliness.md:45-52` | dev 真实 CSP 头含 HMR 例外（允许）；QA 独立提取 ASAR HTML 确认严格 meta CSP 无 unsafe-eval/5188，但 R3-02.1 packaged 运行时阻断验证因 F-01 未执行。 |
| F-07 preload 暴露面 | **CLOSED** | [静态源码]+[运行时-日志] | `src/preload/preload.ts:8-22`、`r2-02-ipc-negative-safeStorage.jsonl:7` | 7 个最小方法，无 ipcRenderer/Node 泄漏。注：`safeStorageTest` 为测试诊断通道且 packaged 仍暴露，与 R3-02.5 字面有张力，但 R3-03 明确要求该冒烟，属有意保留，建议负责人书面豁免。 |
| F-08 utilityProcess 退出/竞态 | **CLOSED** | [运行时-日志]+[静态源码] | `evidence-r2/r2-08-utility-exit.jsonl:2-5`、`src/main/main.ts:283-291,342-356` | T9 completes、T10 exitCode=0/exitObserved=true；finish 竞态已消除（仅 taskProcess===child 才清空）。 |
| F-09 冷/热启动 | **CLOSED（接受 PARTIAL 标注）** | [运行时-日志]+统计 | `r2-04-timing-runs.jsonl:1-6`、`r2-04-startup-stats.json`、`r2-04-startup-INVALID-superseded.jsonl` | cold×3/warm×3 共 6 行齐全，diff=-2/-3ms 解释为真实时序；外部端到端缺样本如实标注，裁决 §1.1.9 接受不重开。 |
| F-10 Git/交付一致性 | **CLOSED（代码 HEAD 一致）/ 待最终交付提交后复核** | [环境实测] git | 本轮 git 输出 | 代码 HEAD=187fa5b、main、clean、无 remote 已核对；R3 三件交付物生成后需再核对同一 HEAD。 |
| F-11 Vitest | **CLOSED** | [运行时-日志] | `evidence-r2/r2-06-vitest.txt:3-20` | vitest run exit=0、2 tests passed、Node24/Vitest 5.1.2。 |
| F-12 safeStorage | **PARTIAL（P2）** | [运行时-日志]dev；[静态源码]实现；packaged/unavailable **未测** | `r2-02-ipc-negative-safeStorage.jsonl:6`、`src/main/main.ts:306-318` | dev `{available:true,roundtrip:true}` PASS 且假值/不记明文正确；packaged 因 F-01 未测；unavailable 分支裁决允许 mock 但当前无证据。 |
| F-13 证据真实性与文件卫生 | **CLOSED** | [静态产物] 文件系统检查 | evidence-r2/**、evidence-r3/**（21 文件非空）；`r2-01-rootcause.md:20-25` | 全部非空、无 0 字节、失效数据重命名标注、名实不符截图已披露；ZIP SHA/大小与文档一致。 |

## 2. R3 专项安全审查结论

1. **packaged CDP 禁用** — 静态 PASS，运行时 NOT RUN。[静态源码] `main.ts:15-25` CDP hook 在 `!app.isPackaged` 内；[静态产物] 独立提取 main.cjs 含 `app.isPackaged && existsSync(flag) && console.warn("...disabled in packaged build")`，无无条件 appendSwitch。
2. **ASAR/ZIP 清单清洁** — 静态 PASS（一项轻微残留已整改）。QA 独立 `asar listPackage` 993 项，顶层仅 `.vite/`、`node_modules/`（生产依赖）、`package.json`。**轻微残留 `node_modules/@vitest` 空目录**——实现 Agent 已在最终 `out-r3deliver` 包加 ignore 并重建，最终包清单无任何禁止项（见 `r3-04-package-cleanliness.md`）。ZIP SHA-256 `c3d726ae…b605`、161,078,653 bytes 与证据一致，ZIP 不入 Git。
3. **生产 CSP 不含 dev origin/unsafe-eval** — 静态 PASS，运行时 NOT RUN。[静态产物] 独立提取 HTML 含严格 meta CSP，无 unsafe-eval/5188/`*`。全 ASAR grep 到 `unsafe-eval`×2、`5188`×3 经定位全部在 main.cjs 的 devCsp 常量分支；packaged 走 prodCsp 且 file:// 下实际生效的是 meta CSP——**与 r3-04"产物 HTML 计数 0"不矛盾，非伪造**。

## 3. QA 给负责人的建议（已纳入整改的部分标注）

1. **F-01 人工验证步骤补强**（实现 Agent 已按建议更新 `r3-01-packaged-launch-blocked.md` §4）：
   - 原步骤要求抓 CSP 响应头是**错误**的（file:// 下 header 不生效）→ 已改为查 meta 标签 + `eval('1+1')` 负向阻断测试；
   - 两个旧目录名不一致 → 已统一为"从最终 ZIP 重新解压到全新目录"（SHA=`c3d726ae…b605`）；
   - 已补带桌面/时钟截图、`query user`/UserInteractive 输出留证；
   - 已并入 R3-02.4/5（sender/导航拦截、netstat 无 9333 端口）与 R3-03（packaged safeStorage roundtrip）。
2. 人工验证完成前维持 BLOCKED，**禁止将 exit=0 解释为通过**。
3. F-04 运行时 sender 负向、F-12 unavailable mock 单测为建议补强项（未执行，保持 PARTIAL）；@vitest 空目录已清理。

## 4. 总体结论与未关闭清单

**不能进入 WP-01 最终 PASS；WP-02～WP-05 继续不放行。**

- 未关闭 **P0（1 项）**：F-01 packaged 干净目录真实交互启动 — OPEN/BLOCKED（连带阻断 R3-02/R3-03 运行时验证）。
- 未关闭 **P1（3 项）**：F-06 packaged CSP 运行时阻断（依赖 F-01）；F-04 null frame/伪造 origin 运行时负向证据；F-10 三件交付同一 HEAD 复核（提交后闭环）。
- 未关闭 **P2（1 项）**：F-12 packaged safeStorage 与 unavailable 分支。

## 5. QA 独立声明

本次复审由与实现 Agent **不同的 Agent / 独立会话**执行，**只读，未修改任何实现文件**。结论基于 HEAD `187fa5b` 的实际 git 命令输出，以及对证据、源码、ZIP/ASAR 产物的独立核对（含自行提取 ASAR 内 HTML/main.cjs 验证 CSP 与 CDP guard）。静态源码、静态产物、运行时日志、人工观察四类严格区分，未把日志当亲跑测试，也未把环境实测当人工验证。未因实现 Agent 声称完成而放宽标准：F-01 维持 OPEN/BLOCKED；未发现直接改写 JSON 的硬伪造。
