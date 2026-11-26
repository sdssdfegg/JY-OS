# ADR-UI-001：JY-OS 设计系统技术选型与 Token 体系

- 状态：Accepted（UI-00 范围内）
- 日期：2026-11-26
- 决策者：执行 Agent（在 UI-00 授权范围内）；最终验收人为项目负责人 ChatGPT
- 相关工作包：UI-00（设计语言与组件系统）— 隔离展示原型，非产品代码

## 背景

WP-01 已验收，WP-02～WP-05 与 UI-01 未放行。项目负责人签发 UI-00，要求先建立未来所有页面/Agent/画布/App 扩展必须遵循的统一设计语言与组件基础，避免各 AI Agent 各自写 CSS。需要在隔离原型中验证技术组合并形成规范，不开发正式产品 UI。

基线冻结：Node 24.22.3 / pnpm 12.23.0 / Vite 8.3.8 / React 19.3.1 / TypeScript 7.0.2 / oxlint 1.95.0（不得升级）。

## 决策

1. **样式工具**：Tailwind CSS 4.3.5，使用官方 `@tailwindcss/vite` 插件（不引入 PostCSS 配置到本隔离原型）。
2. **组件原语**：shadcn/ui 源码可拥有模式 + **Base UI 1.9.0** 为唯一原语体系；不在同一组件体系混用 Radix。Radix 1.3.1 仅作为选型对比的最小验证探针，验证后从依赖移除。
3. **图标**：lucide-react 1.81.0，统一线性图标。
4. **Token 单一来源**：`src/styles/tokens.css` 中的 JY-OS 语义 Token（`--jy-*`）。通过 Tailwind v4 `@theme inline` 映射为工具类（`bg-jy-surface`、`text-jy-text`、`border-jy-border` 等）。组件不得散落硬编码颜色。
5. **主题**：浅色为默认、深色为完整成套值（分离的表面层级、边框、文本、语义色、阴影），非简单反转背景。`.dark` 类切换。
6. **运行载体**：隔离 Vite + React Gallery，独立 `package.json`/lockfile；本轮不嵌入 Electron（任务书 §4.4 允许），UI-01 再处理工作台 Electron 集成。

## 候选方案与理由

| 方案 | 结论 | 理由 |
|---|---|---|
| shadcn + Base UI | **选中** | 官方 2026-07 起新项目默认；同团队构建、内建 a11y；本机实测在当前基线 typecheck/build PASS；单包、源码可拥有、Token 可控。 |
| shadcn + Radix | 未选（仍受支持） | 成熟稳定但为本轮非默认路径；双原语并存会增加混用风险；本机实测兼容但无额外收益。 |
| 完整 UI 框架（MUI/Ant Design/Chakra/Mantine） | 排除 | 任务书禁止；与"源码可拥有、Token 驱动、统一设计语言"目标冲突。 |

兼容性与许可证证据见 `docs/design-system/UI-00-技术选型与依赖清单.md` 与 `prototypes/ui-design-system/docs/evidence/ui-00-compat-probe.txt`。

## Token 体系摘要

- 品牌色：克制的 ink-indigo（`--jy-brand-500`），仅用于主操作/选中/少量识别。
- 中性层级：`--jy-bg` / `surface` / `surface-2` / `surface-3` / `border` / `border-strong`。
- 文本层级：`--jy-text` / `text-secondary` / `text-muted` / `text-disabled` / `text-on-brand`。
- 语义色：`--jy-success` / `warning` / `danger` / `info`（**仅图形色**：边框/图标/色块），浅深主题各一套；**文本前景**另用 `--jy-*-text`（R1-01 分离，AA≥4.5），危险按钮用主题适配 `--jy-danger-foreground`。
- 焦点环 `--jy-focus-ring`（`:focus-visible` 2px + offset）；选中态 `--jy-selected-bg/text`。
- R1-01 对比度修正：`--jy-text-muted` 浅 `#8a929f`→`#5f6775`、深 `#7d8796`→`#949eac`；新增 4 个语义文本前景 token 与 danger-foreground；可复现审计脚本 `scripts/audit-contrast.mjs`（退出码 0，0 失败）。
- R1-04 尺度单一来源：`tokens.css` 补齐字号/行高/间距/控件高度/图标/z-index/布局 Token；z-index 等无 `@theme` 命名空间者用 `@utility` 引用 `--jy-*`；Gallery/组件任意像素值清零。
- R1B-02 尺度规则修正为**方案 B（两层来源）**：`--jy-*` 为品牌/语义 Token；Tailwind 核心 scale（`px-2.5`/`gap-1.5`/`py-1.5` 等 2/6/10px 微调）为独立的通用布局来源，不再声称“等价于 JY-OS Token”。禁止任意像素值，禁止把 Tailwind 核心尺度用于语义色/品牌字号/z-index。详见 Token 清单 §6b。
- R1B-02 组件语义修正：Menu danger 文本用 `text-jy-danger-text`（`text-jy-danger` 仅图形）；Dialog Popup 用 `z-jy-dialog`、Backdrop 用 `z-jy-overlay`。
- 圆角 4/6/8px（小圆角、工具感）、边框 1px、三级阴影、动效 120/180ms + `prefers-reduced-motion`。
- 字体：Segoe UI + Microsoft YaHei UI / PingFang SC / Noto Sans CJK SC 系统栈；数字用 tabular-nums。

完整清单见 `docs/design-system/JY-OS-设计Token-v0.1.md`。

## 组件边界

Gallery 中的组件分为两层：
- `src/components/ui/`：可复用的基础组件（Button、Input、Tabs、Dialog、Menu、Select、Checkbox、Switch、Badge、Card、Tooltip、Toast、Progress、Skeleton 等），基于 Base UI 原语 + JY-OS Token，源码可拥有，供后续模块直接复制/引用。
- `src/components/gallery/`：仅用于展示的 Section 组件（色彩/排版/间距/骨架示意等），不是产品页面。

禁止：正式产品目录（`apps/`、`packages/`）本轮创建；修改 WP-01 桌面壳；引入真实模型/MCP/凭证；用 emoji 作图标。

## 代价与回退

- 代价：Base UI 生态历史短于 Radix；本轮只验证 Gallery 覆盖的组件，未来新增高级组件需再验证。
- 回退：若 Base UI 在 UI-01 遇到阻断，可切换到 shadcn + Radix（`shadcn init -b radix` 官方支持），因 shadcn 抽象一致，组件 API 层改动可控；Token 体系与文档不依赖具体原语，可保留。
- 未升级任何基线版本；未修改根配置；隔离原型可整体删除而不影响已验收资产。

## 待验证 / 已知限制

- [运行时] Gallery 已在独立 Vite 预览验证交互与构建（见 UI-00 handoff）；**[尚未] Electron 内集成**。
- [推断] 高 DPI 与聚焦顺序在真实 Electron 窗口中的表现需 UI-01 再验证。
