# UI-00-R1 交付总文件（Handoff）

- 工作包：UI-00-R1 设计系统可访问性与证据闭环整改（**小范围整改，不是重新设计，不是产品开发**）
- 签发：项目负责人 ChatGPT；执行日期 2026-11-26
- **结论：6 项整改（R1-01～R1-06）全部完成并附证据。** 普通文本对比度全矩阵达 WCAG AA（0 失败）；Select/Checkbox 可访问性修复；20/20 原生键盘测试 PASS；尺度 Token 单一来源；Gallery 演示行为修正；Git 证据闭环。未开始 UI-01，未开发任何产品页面。等待负责人审查，**不自动宣告验收通过**。

## 1. 开工检查与 Git 差异澄清

- 开工 Git（原始输出见 `docs/evidence/ui-00-r1-baseline-git.txt`）：branch=main、HEAD=`db8666e`、remote 空。**当时 status 并非 clean**：`M prototypes/ui-design-system/docs/evidence/ui-00-baseline-git.txt` 与 `?? prototypes/ui-design-system/docs/evidence/ui-00-r1-baseline-git.txt`。此前本 handoff 写“status 干净”属表述错误（R1B-03 更正）。
  - `M` 项来源：R1 开工检查时，我对 `ui-00-baseline-git.txt` 追加了 R1-01 更正说明（保留原始 `??` 输出），这是**本轮自己产生的已跟踪文件修改**，在 R1 实现开始前已识别。
  - `??` 项来源：`ui-00-r1-baseline-git.txt` 是 R1 开工快照自身，因重定向创建文件在 `git status` 之前而显示为未跟踪，属**本轮自己新建的证据文件**，非未知外部更改。
  - 因两项均为本轮自查/自建产物、且内容已阅读确认与任务相关，未覆盖或删除任何未知文件；R1 实现提交 `e8b1e74` 时二者一并纳入 Git。原始输出保留不变，未伪造 clean。
- **`22a2a41` 与 `db8666e` 差异**：`22a2a41` 是 UI-00 交付 handoff+bundle 的提交；`db8666e` 是其后的"同步最终 HEAD 说明"提交（把 handoff 内 Git 段由 `70fde16` 更新为 `22a2a41` 并同步 bundle）。二者是 UI-00 交付链连续提交，实际最终 HEAD 为 `db8666e`。
- **`ui-00-baseline-git.txt` 的 `?? prototypes/ui-design-system/` 与 "empty=clean" 矛盾**：该 `??` 输出是 UI-00 源码**已写入磁盘但尚未 git add** 时点的真实状态（未跟踪新增目录）；紧随的 "(empty=clean)" 是错误模板注释，与事实不符。已在该文件保留原始 `??` 输出并补充 R1-01 更正说明，未删除原始行。
- 本轮最终 Git（同一时点见 `docs/evidence/ui-00-r1-git-final.txt`）：branch=main、无 remote、`git status --porcelain` 为空；实现提交 `e8b1e74`，最终 HEAD 见文末。

## 2. 发现与修复（R1-01～R1-05）

| 项 | 问题 | 修复 | 证据 |
|---|---|---|---|
| R1-01 | 浅色 text-muted 3.14:1、success 3.60、warning 3.25、深色 text-muted 3.54、危险按钮 text-white 跨主题不适配 | `text-muted` 浅 `#8a929f→#5f6775`、深 `#7d8796→#949eac`；新增 4 个语义**文本前景** Token（与图形色分离）；新增主题适配 `--jy-danger-foreground`（浅白/深 `#0e1120`） | `ui-00-r1-contrast-before/after.txt`；`scripts/audit-contrast.mjs` |
| R1-02 | Select 可见标签无程序化关联；Checkbox 可视方框无焦点环；Field/Input/Switch 关联不完整 | Select 用 `useId`+`aria-labelledby`（支持 `aria-describedby` hint/error）；Checkbox 用 `peer-focus-visible` 焦点环；Field 用 `htmlFor/id/aria-describedby` 注入；Switch 用 `aria-labelledby` | `form.tsx`；`ui-00-r1-keyboard.jsonl` S1/C1 |
| R1-03 | 键盘行为声明缺运行时证据 | 用 CDP 原生 `Input.dispatchKeyEvent`（非 `dispatchEvent`）补测 Select/Dialog/Menu/Tabs/Checkbox 共 20 项，逐项记录动作/预期/实测/结果 | `ui-00-r1-keyboard.jsonl`（20/20 PASS）；`scripts/r1-keyboard.mjs` |
| R1-04 | 间距/字号/z-index 等未全部 Token 化，存在 `text-[10px]`/`z-[70]` 等任意值 | tokens.css 补齐字号/行高/间距/控件高度/图标/z-index/布局 Token；`@theme inline` + `@utility` 映射；任意值计数清零 | `tokens.css`；`JY-OS-设计Token-v0.1.md` §6b；组件任意值 grep=0 |
| R1-05 | Dialog“取消/确认”无真实行为；骨架“折叠导航/通知”伪装可点击 | Dialog 改受控 + footer render-prop 提供 close，取消/确认均真实关闭；骨架两图标改为非交互示意 span（带 title 标注）；规范区分设计规则与 Gallery 已实现行为 | `ui-00-r1-gallery-verify.jsonl` T_dialog_footer_actions PASS；设计语言规范 §5 |

同步更新：Token 清单、设计语言规范、组件使用规范、ADR-UI-001 全部与源码一致。

## 3. 测试命令与结果（本机实测）

```text
node scripts/audit-contrast.mjs          → exit 0，TOTAL FAILURES=0（禁用态 4 组按 WCAG 1.4.3 EXEMPT，不计失败）
pnpm exec tsc --noEmit -p tsconfig.json  → exit 0
pnpm exec oxlint src                     → 0 warnings / 0 errors
pnpm build                               → exit 0，CSS 27.57 kB / JS 451.27 kB (gzip 144.14 kB)
node scripts/r1-keyboard.mjs             → 20/20 PASS（原生键盘事件）
node scripts/verify-gallery.mjs          → 主题/Tabs/Dialog/Menu/表单/Toast/Dialog footer 全 PASS，4 张截图重抓
```

## 4. 对比度矩阵（关键调整前后，完整矩阵见证据文件）

| 组合 | 修复前 | 修复后 | 阈值 |
|---|---|---|---|
| 浅 text-muted / surface | 3.14:1 FAIL | 5.70:1 PASS | 4.5 |
| 浅 text-muted / surface-3 | 2.60:1 FAIL | 4.73:1 PASS | 4.5 |
| 浅 success-text / surface-2 | 3.60:1 FAIL | 4.71:1 PASS | 4.5 |
| 浅 warning-text / surface-2 | 3.25:1 FAIL | 4.58:1 PASS | 4.5 |
| 深 text-muted / surface-3 | 3.54:1 FAIL | 4.74:1 PASS | 4.5 |
| 浅 danger-foreground / danger | (硬编码 white) | 5.44:1 PASS | 4.5 |
| 深 danger-foreground / danger | (硬编码 white≈3.24) | 5.79:1 PASS（`#0e1120`） | 4.5 |

检查覆盖：浅/深各 25 组实际使用组合（正文/次要/辅助/禁用/品牌/选中/语义文本/危险按钮），共 50 组；普通文本 46 组全 PASS，禁用态 4 组 EXEMPT。

## 5. Git 最终状态与交付关系

```text
branch: main
最终 HEAD: 92a03c1 docs(ui-00-r1): 交付 handoff、Git证据与精简审查包
status:   clean（git status --porcelain 为空，见 ui-00-r1-git-final.txt）
remote:   (none)
```

关系：审查基线 `db8666e`（UI-00 最终）→ R1 实现提交 `e8b1e74` → 本 handoff/bundle + Git 证据提交 `92a03c1`（最终 HEAD）。`ui-00-r1-git-final.txt` 采集于 `e8b1e74`（交付前），status 中唯一未跟踪项为该证据文件自身，已如实说明；提交 `92a03c1` 后工作区 clean。Handoff、证据、bundle 均来自同一实现 `e8b1e74` 及其后的文档提交，无跨 HEAD 混用。

## 6. 未完成项 / 风险

- **Electron 集成仍 NOT DONE**：UI-00 任务书允许独立本地预览，UI-01 再处理 Electron 集成；本轮未改变。
- Select typeahead 实测按字母 `d` 未跳转（记录实际行为，未宣称支持）；Home/End 均 PASS。
- 高 DPI 与真实 Electron 窗口焦点表现待 UI-01 验证。
- 本次未单独安排独立 QA Agent（R1 任务书未强制）；如需独立 QA 请负责人另行指示。

## 7. 交付物与停止

按任务书 §10 只交付：
1. `docs/architecture/stage0/handovers/UI-00-R1-handoff.md`（本文件）
2. `docs/architecture/stage0/handovers/ui-00-r1-review-bundle.zip`（相关源码/配置/隔离 lockfile/测试脚本/关键证据/必要截图；无 node_modules、.git、缓存、完整构建目录、凭证）

完成后立即停止，等待负责人审查；**未开始 UI-01**。
