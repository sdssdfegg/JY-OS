# WP-01 / WP-01-R1 交付总文件（Handoff）

- 工作包：WP-01 桌面容器验证 + WP-01-R1 补充验证
- 授权依据：《JY-OS WP-01 审查裁决与补充验证及 AI 交付规范 v0.2》（2026-11-26）第 4 节 R1-01～R1-07
- 执行日期：2026-11-26
- 执行 Agent：AI 技术执行工程师（本仓库本地身份 `JY-OS`）
- 参考机：JY-OS Reference Machine R1（见 `docs/architecture/stage0/reference-machine-profile.md` v0.2）
- **状态：CONDITIONAL（有条件）** — R1-01/R1-03(部分)/R1-05/R1-06/R1-07(记录缺口) 完成；R1-02 UI 端到端与 R1-04 冷/热启动未达裁决完整门槛，如实报告，不伪造。

## 一句话结论

Electron 45.5.0 + Forge 8.0.1 + Vite 8.3.8 + React 19.3.1 + TS 7.0.2 + Oxlint 1.95.0 工具链在 Node 24.22.3 主机环境下完成安装/类型检查/lint/构建/打包；后台任务隔离、取消、文件读取安全边界、空闲内存与镜像校验有本机实测证据；但 UI 端到端 Ping 往返因 renderer 白屏未通过，冷/热启动未严格按裁决定义区分，需负责人裁决是否补测。

## 1. 本次变更文件清单

新增：
- `.nvmrc`、`/.node-version`（均 `24.22.3`）
- `docs/architecture/stage0/handovers/WP01-handoff.md`（本文件）
- `docs/architecture/stage0/handovers/wp01-review-bundle.zip`（精简证据包）
- `docs/architecture/stage0/handovers/evidence/*`（R1-01/06/07 证据 md；原始 JSONL/CSV/PNG 在 `prototypes/desktop-shell-spike/evidence-r1/`）
- `prototypes/desktop-shell-spike/scripts/r1-*.mjs`、`cdp-*.mjs`（验证脚本）

修改：
- `prototypes/desktop-shell-spike/package.json`（加 `packageManager: pnpm@12.23.0`）
- `prototypes/desktop-shell-spike/forge.config.ts`（outDir 多次调整；最终 `out-cdp3`）
- `prototypes/desktop-shell-spike/src/main/main.ts`（CDP hook、renderer 加载修复、启动打点）
- `prototypes/desktop-shell-spike/pnpm-lock.yaml`、`perf-raw.jsonl`
- `.gitignore`（排除 out*/.tools/flag/node_modules）

## 2. Git 状态

- 分支：`main`；remote：**无**（未推送）；工作区：见提交后 `git status --short`
- 本轮提交（见第 10 节 git log）：最后一次提交 hash 见下方"Git 证据"
- 未提交大型安装包、Electron 二进制、`node_modules`、缓存、凭证（.gitignore 已排除，逐项 `git check-ignore` 验证）

## 3. 测试矩阵（R1-01～R1-07）

| ID | 项目 | 结果 | 实际命令 / 证据 | 证据路径 |
|---|---|---|---|---|
| R1-01 | Node 24.22.3 复验 | **PASS** | 官方源下载 zip + SHA256 匹配 `e612af99…5d9f`；`node --version=v24.22.3`；`corepack pnpm --version=12.23.0`；`pnpm install --frozen-lockfile`=0；`tsc --noEmit`=0；`oxlint`=0 warning/error；`pnpm make`=0（zip 158,535,454 B） | `evidence/r1-01-node24-evidence.md` |
| R1-02 | IPC UI 端到端 | **FAIL / NOT RUN** | CDP 驱动 dev 原型（Vite 5188 + Electron CDP 9333）点击 IPC Ping：`ui_before=""`、`buttons=[]`、截图为**纯白空白页**，`pong/win32` 未显示。应用已启动、CDP 已连接、页面 URL 正确，但 React 未渲染。`[WP01] startup-did-finish-load elapsed_ms=1070`。未修改断言制造通过。 | `evidence-r1/r1-full.jsonl`、`r1-02-ipc-ui.png`、`r1-02-ui-dev.jsonl` |
| R1-03 | 文件对话框与读取安全 | **PARTIAL** | 逻辑等价验证（与 main.ts L145-156 相同校验）：valid_small(110B)=读 OK；边界 262144B=读 OK 截断 4096 字符；262145B=拒绝；无效 UTF-8=安全处理；无写/删接口=静态确认 OK。**对话框取消路径 NOT RUN**（原生系统对话框需人工交互）。 | `evidence-r1/r1-03-file-safety.jsonl` |
| R1-04 | 冷/热启动 | **PARTIAL** | dev 模式 9 次内部 did-finish-load：789/899/787/869/816/846/839/809/1070 ms；综合脚本 `external_spawn_to_page=6860ms`。**未严格区分"首次进程启动"与"热进程启动"各 3 次**，OS 文件缓存未清空（无可复现控制方法）。packaged 模式 stdout 不输出 console.log，无法采集。 | `perf-raw.jsonl`、`evidence-r1/r1-full.jsonl`、`r1-04-startup.jsonl` |
| R1-05 | 空闲内存 | **PASS** | 稳定 60s 后连续采样 61s（间隔 ~1s），4 个 electron 进程各 44 样本：PID4948 WS≈93.8MB/PM≈38.7MB；PID9776 WS≈98.6MB/PM≈77.7MB；PID17940 WS≈126.9MB/PM≈41.9MB；PID37132 WS≈59.0MB/PM≈13.9MB。进程树 Working Set 求和中位数≈378.3MB（**共享页重复计数**），Private Bytes 求和中位数≈172.2MB。 | `evidence-r1/r1-05-memory.csv`、`r1-05-memory-stats.json` |
| R1-06 | 镜像下载校验 | **PASS** | 第三方镜像 npmmirror URL + electron 官方 npm 包 checksums.json 期望值；实际 SHA256 `20155c8b…69bd` == 期望，19s 下载 158,528,093 B，退出码 0。已声明 npmmirror 非官方源。 | `evidence/r1-06-mirror-checksum.md` |
| R1-07 | Electron 安全静态复核 | **PARTIAL（含 2 缺口）** | nodeIntegration=false(L65)/contextIsolation=true(L63)/sandbox=true(L64)/webSecurity=true(L66) PASS；preload 最小 API(preload.ts L8-20)、通道 allowlist(contracts.ts L7-12) PASS；**缺口 A：无 CSP**；**缺口 B：IPC 4 个 handler 未校验 senderFrame**（main.ts L131/135/159/203）。详细行号见证据。 | `evidence/r1-07-security-review.md` |

## 4. 性能原始数据摘要

- 冷/热启动：见 R1-04；内存原始 CSV 177 行（含表头）+ 统计 JSON；启动均值（9 次 preliminary）≈853ms（内部 did-finish-load）。
- 包体：Node24 下 zip 158,535,454 B；packaged 解压目录约 358MB。
- 全部原始文件：`prototypes/desktop-shell-spike/evidence-r1/` 与 `perf-raw.jsonl`（精简包内含副本）。

## 5. 安全 / 许可证 / 网络源 / 版本

- 安全缺口：CSP 缺失、IPC 发送方未校验（R1-07，均为 Stage 1 必做项，本轮未擅自修复）。
- 无凭证/密钥进代码或日志；selftest 证据含本地绝对路径（测试用，非生产），建议 Stage 1 脱敏。
- 许可证：核心依赖 MIT / Apache-2.0（见 `dependency-license-inventory.md`），无 GPL/AGPL。
- 网络源：Node 24 来自官方 nodejs.org（SHA 校验）；Electron 二进制来自第三方镜像 npmmirror（SHA 校验，R1-06）；npm registry 官方。
- 版本基线：Node 24.22.3 / pnpm 12.23.0 / Electron 45.5.0 / Forge 8.0.1 / Vite 8.3.8 / React 19.3.1 / TS 7.0.2 / Oxlint 1.95.0（已写入 .nvmrc/.node-version/packageManager）。

## 6. 未解决问题 / 风险 / 需负责人决定

1. **R1-02 UI 白屏**（阻断 WP-01 完整验收）：React 未渲染，原因未完全定位（疑 Vite dev server 模块加载或 preload 注入）。需决定：本阶段继续定位，还是接受为"已验证 IPC 通道注册 + 主进程逻辑"并把 UI 往返留待 Stage 1。
2. **R1-04 冷/热定义**：现有数据未严格区分，OS 缓存未控制。需决定是否接受 PARTIAL。
3. **R1-07 两个缺口**：CSP 与 senderFrame 校验建议在 Stage 1 工程基线修复，是否在本阶段补做？
4. **Tauri 对照**：未在 WP-01 授权范围，未做。
5. **Electron 进程内 `process.versions.node`**：未单独采集（官方声明 Electron 45.5.0 内嵌 Node 24.22.3）。
6. **QA 独立性**：R1-07 由执行 Agent 以独立审查视角完成，若负责人要求真正第三方 QA 需另行安排。

## 7. 回滚方式

- Git：`git log` 找到本轮提交前 hash（`bf46efc` 为 R1 前基线），`git revert <hash>` 或 `git reset --hard bf46efc`（本地，需用户确认）。
- 版本文件：删除 `.nvmrc`/`.node-version`、移除 package.json 的 `packageManager` 字段即可回退版本声明。
- 隔离 Node24：`rm -rf prototypes/.tools/node24`（本机临时运行时，非用户环境）。
- 无 remote，所有变更仅在本地。

## 8. 明确声明未做事项

- 未开始 WP-02（画布基准）、WP-03（数据库/任务引擎）、WP-04（Agent/MCP）、WP-05（QA 独立审查）。
- 未开发任何正式产品功能、UI 页面、业务模块。
- 未安装大型系统工具链（MSVC/Windows SDK/VS Build Tools/Rust）。
- 未设置 Git remote、未推送。
- 未接入真实付费模型、真实 MCP Server、生产账户或用户密钥。
- 未伪造任何测试、截图、性能数据或通过状态；R1-02 失败如实报告。
- 未把第三方镜像描述成官方源。

## 9. Git 证据（[本机实测]，2026-11-26）

```text
branch:  main
remote:  (none) — 未设置、未推送
status:  clean（git status --short 为空）
commit:  6a3a8c5 feat(wp01-r1): Node24 复验、内存采样、镜像校验与安全复核证据
git log -5 --oneline:
  6a3a8c5 feat(wp01-r1): Node24 复验、内存采样、镜像校验与安全复核证据
  bf46efc docs(wp01): 更新报告中的 Git 提交状态
  2b6c740 chore(wp01): 移除调试用临时诊断文件
  b61588e feat(wp01): Electron 桌面容器最小验证原型与测试证据
  fc6bf10 docs(governance): 复核GPU显存8192MiB与会话状态,参考机记录升v0.2
```

注：本 handoff 文件的 Git 证据段在提交 `6a3a8c5` 后填入，最终再次提交后 hash 会变化；以 `git log -1` 为准。所有变更仅在本地，无 remote。

> 详细原始证据见 `wp01-review-bundle.zip` 与本地 `prototypes/desktop-shell-spike/evidence-r1/`。WP-01-R1 完成后停止，等待负责人书面裁决。
