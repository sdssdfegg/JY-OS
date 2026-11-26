# UI-00-R1B 交付总文件（Handoff）

- 工作包：UI-00-R1B 验收尾项闭环（小范围证据、Token 规则与文档一致性收尾）
- 签发：项目负责人 ChatGPT；执行日期 2026-11-26
- **结论：6 项尾项全部关闭。** Dialog 双向边界循环由正确原生事件验证；测试脚本 FAIL 真实非零退出；typeahead 标 NOT SUPPORTED；Token 尺度规则统一为方案 B；组件语义与文档能力声明修正；对比度统计 54/50/4/0 实测一致。未修改禁止目录，未开发 UI-01。等待负责人审查，**不自动宣告验收通过**。

## 1. 完成与未完成

**完成（对应 R1B-01～R1B-03）：**
1. Dialog 正向 Tab 边界循环：从最后可聚焦元素按原生 Tab → 回到第一个，仍在 Dialog 内。
2. Dialog 反向 Shift+Tab 边界循环：从第一个元素按**单一带 Shift modifier（8）的原生 Tab 事件**（配对 keyDown/keyUp）→ 回到最后一个，仍在 Dialog 内。
3. 测试退出码：`r1-keyboard.mjs` / `verify-gallery.mjs` 遇 FAIL / 页面失败 / 目标缺失 / 异常均非零退出；`finally` 只清理不强制 exit(0)；PASS / PARTIAL / NOT SUPPORTED / FAIL 分别统计。
4. typeahead 改 `NOT SUPPORTED`，不计入功能 PASS；组件规范明确不承诺、未来用 Combobox。
5. Token 尺度规则改方案 B（两层来源），文档与源码一致；Menu danger 用 `text-jy-danger-text`；Dialog Popup 用 `z-jy-dialog`、Backdrop 用 `z-jy-overlay`。
6. Select disabled / Checkbox indeterminate 从“已支持”改为“未来能力 / 当前未实现”。
7. 对比度重跑 54/50/4/0；脚本路径从 `import.meta.url` 推导，两种调用方式输出一致。
8. Git 基线历史说明修正；最终快照归档。

**未完成（如实标注）：**
- **Select typeahead 未实现**（本轮明确 NOT SUPPORTED / NOT IN SCOPE，非本轮范围）。
- **Select disabled、Checkbox indeterminate 未实现**（文档已标为未来能力；本轮选择文档对齐而非扩功能）。
- Electron 集成仍 NOT DONE（UI-01 范围）；高 DPI 真实 Electron 窗口表现待 UI-01 验证。
- 本轮未安排独立 QA Agent（任务书未强制）。

## 2. 修改文件清单

源码：`src/components/ui/overlays.tsx`（Dialog z 层级、Menu danger 文本 token）。
脚本：`scripts/r1-keyboard.mjs`（重写：原生双向循环、退出码、分类统计、typeahead、import.meta.url 路径）、`scripts/verify-gallery.mjs`（退出码、tally、路径）、`scripts/audit-contrast.mjs`（import.meta.url 路径 + 每主题统计）。
文档：`docs/design-system/JY-OS-组件使用规范-v0.1.md`（键盘证据矩阵、typeahead、Select/Checkbox 能力）、`docs/design-system/JY-OS-设计Token-v0.1.md`（§6b 方案 B）、`docs/architecture/adr/ADR-UI-001-design-system.md`（R1B 修正）、`docs/architecture/stage0/handovers/UI-00-R1-handoff.md`（Git 基线更正）。
证据（新增）：`ui-00-r1b-baseline-git.txt`、`ui-00-r1b-keyboard.jsonl`、`ui-00-r1b-gallery-verify.jsonl`、`ui-00-r1b-exitcode-probe.txt`、`ui-00-r1b-contrast.txt`、`ui-00-r1b-final-git.txt`。
历史证据：`ui-00-r1-keyboard.jsonl`、`ui-00-r1-gallery-verify.jsonl`、`ui-00-r1-contrast-after.txt` 均加 `SUPERSEDED` 头行，原内容保留未删。

## 3. 实际命令及退出码

```text
node scripts/r1-keyboard.mjs                        → exit 0
  SUITE_RESULT {PASS:20, PARTIAL:0, NOT SUPPORTED:1, FAIL:0}
node scripts/r1-keyboard-FAILPROBE.tmp.mjs（临时副本，注入1个FAIL） → exit 1
  SUITE_RESULT {PASS:19, PARTIAL:0, NOT SUPPORTED:1, FAIL:1}   ← 证明 FAIL 传递非零
node scripts/verify-gallery.mjs                     → exit 0
  SUITE_RESULT {PASS:9, FAIL:0}
node scripts/audit-contrast.mjs（原型目录调用）      → exit 0
  TOTAL: 54 groups | 50 PASS | 4 EXEMPT | 0 FAIL | 0 MISSING
node prototypes/ui-design-system/scripts/audit-contrast.mjs（仓库根调用） → exit 0，输出与上逐字一致
pnpm exec tsc --noEmit -p tsconfig.json             → exit 0
pnpm exec oxlint src                                → 0 warnings / 0 errors
pnpm build                                          → exit 0
```

临时失败探针副本已移出项目目录（`scripts/r1-keyboard-FAILPROBE.tmp.mjs` 不再存在），正式脚本 `grep INTENTIONAL FAIL PROBE` = 0。

## 4. 键盘原生测试矩阵（证据 `ui-00-r1b-keyboard.jsonl`）

| ID | 动作 | 实测 | 结果 |
|---|---|---|---|
| D1 | 聚焦触发按钮 Enter 打开 | dialog 打开、焦点进入 | PASS |
| D2 | 从最后可聚焦元素（确认删除，index2）按原生 Tab | 焦点回到 index0（关闭按钮），inside=true | **PASS（正向边界循环）** |
| D3 | 从第一个元素（index0）按单一 Shift+Tab（keyDown+keyUp 均 modifiers=8） | 焦点回到 index2（确认删除），inside=true | **PASS（反向边界循环）** |
| D4 | Escape 关闭 | 关闭且焦点返回触发按钮 | PASS |
| S1–S8 | Select 标签关联、Enter 打开、ArrowDown/Home/End、Enter 确认、Escape | 全部符合预期 | PASS ×8 |
| S6 | 字母 `d` typeahead | 高亮未跳转 | **NOT SUPPORTED**（不计 PASS） |
| M1–M4 | Menu Enter/Space 打开、ArrowDown、Enter 执行 | 符合预期 | PASS ×4 |
| T1–T3 | Tabs ArrowRight/End/Home | 符合预期 | PASS ×3 |
| C1–C2 | Checkbox 原生 Tab 焦点环、Space 切换 | 符合预期 | PASS ×2 |

合计 PASS 20 / PARTIAL 0 / NOT SUPPORTED 1 / FAIL 0。旧 `ui-00-r1-keyboard.jsonl` 已标 superseded，保留历史。

## 5. 对比度统计

实际运行 `audit-contrast.mjs`（非改文案）：light 27 组（25 PASS / 2 EXEMPT）、dark 27 组（25 PASS / 2 EXEMPT）、**合计 54 组 / 50 PASS / 4 EXEMPT / 0 FAIL / 0 MISSING**。4 个 EXEMPT 为禁用态文本（WCAG 1.4.3 非活动组件豁免），全部组合与阈值见 `ui-00-r1b-contrast.txt`。

## 6. Git 最终状态与 HEAD 关系

```text
branch: main
remote: (none)
status --porcelain: 空（最终提交后）
工作链：6c24498（R1B 开工 HEAD）
      → 010a713（R1B 实现+证据提交）
      → 25b39e6（R1B 交付文档首次提交）
      → <最终同步 HEAD>（本 handoff 最终 HEAD 回填，交付后 git log -1 实测）
```

快照 `ui-00-r1b-final-git.txt` 采集于实现提交 `010a713` 之后、交付文档提交之前，如实记录 HEAD=`010a713` 与唯一自指未跟踪项（快照文件自身）。由于“在文件中记录包含该文件自身的提交 hash”存在自指限制，最终 HEAD 以交付后 `git log -1 --oneline` 为准；本 handoff 与最终回复给出最终 HEAD，不伪造快照时点。开工快照 `ui-00-r1b-baseline-git.txt` 记录开工时真实 clean（采集于任何 R1B 文件写入前）。

## 7. 已知风险 / 未做事项 / 回滚方式

- 风险：Select 无 typeahead/disabled、Checkbox 无 indeterminate（均已文档化为未来能力，不影响当前 Gallery）；verify-gallery 的 Escape 冒烟仍用 DOM dispatch，权威原生证据在 r1-keyboard.mjs。
- 未做：UI-01、Electron 集成、正式产品页面、WP-02～WP-05。
- 回滚：本轮为独立提交，可用 `git revert <010a713>` 与 `git revert <最终交付提交>` 逆序回滚；不改 WP-01 与根配置，回滚不影响已验收资产。历史证据文件仅加 SUPERSEDED 头行，可安全还原。

## 8. 交付物与停止

仅交付：`UI-00-R1B-handoff.md`、`ui-00-r1b-review-bundle.zip`。完成后立即停止，等待 ChatGPT 最终验收。未通过前不冻结设计系统 v0.1、不开始 UI-01 / WP-02～WP-05、不开发正式产品页面。
