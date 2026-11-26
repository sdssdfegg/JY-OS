# JY-OS 设计 Token 清单 v0.1

- 日期：2026-11-26
- **单一来源**：`prototypes/ui-design-system/src/styles/tokens.css`（本文为可读清单，值与源码一致；冲突时以源码为准）
- 命名规则：语义前缀 `--jy-` + 类别 + 层级；组件只引用语义 Token 或 Tailwind 映射工具类，不写死颜色。

## 1. 品牌色（ink-indigo）

| Token | 浅色 | 深色 | 用途 |
|---|---|---|---|
| `--jy-brand-50` | `#eef2ff` | `#1b2044` | 选中背景 / 极浅品牌底 |
| `--jy-brand-100` | `#e0e7ff` | `#232a5c` | 浅品牌底、深色选中底 |
| `--jy-brand-300` | `#a5b4fc` | `#6c78d8` | 弱品牌强调 |
| `--jy-brand-500` | `#4f5bd5` | `#8b95f0` | 主操作、焦点环基色 |
| `--jy-brand-600` | `#3f49bd` | `#a3acf5` | 主操作 Hover/Pressed |
| `--jy-brand-700` | `#323a96` | `#c2c8fa` | 选中文字、深强调 |

## 2. 中性表面与边框

| Token | 浅色 | 深色 | 用途 |
|---|---|---|---|
| `--jy-bg` | `#f6f7f9` | `#14171d` | 页面背景 |
| `--jy-surface` | `#ffffff` | `#1c2028` | 面板/卡片主表面 |
| `--jy-surface-2` | `#f0f2f5` | `#232833` | 次级表面、Hover 底 |
| `--jy-surface-3` | `#e7eaef` | `#2c323e` | 三级表面、Pressed/输入底 |
| `--jy-overlay` | `rgba(18,22,33,.42)` | `rgba(6,8,12,.62)` | 模态遮罩 |
| `--jy-border` | `#d8dce3` | `#343b47` | 默认边框 |
| `--jy-border-strong` | `#bcc2cc` | `#4a5361` | 强调边框 |

## 3. 文本与状态

| Token | 浅色 | 深色 | 用途 |
|---|---|---|---|
| `--jy-text` | `#1b1f27` | `#e7eaf0` | 主文本 |
| `--jy-text-secondary` | `#525a68` | `#aeb6c3` | 次要文本 |
| `--jy-text-muted` | `#5f6775` | `#949eac` | 辅助/占位文本（R1-01 调深/调亮至 AA：最差表面 4.73/4.74:1；修复前浅色 3.14、深色 3.54） |
| `--jy-text-disabled` | `#b3b9c3` | `#5c6573` | 禁用文本 |
| `--jy-text-on-brand` | `#ffffff` | `#0e1120` | 主色底上的文字 |
| `--jy-focus-ring` | `#4f5bd5` | `#8b95f0` | 焦点环 |
| `--jy-selected-bg` | `var(--jy-brand-50)` | `var(--jy-brand-100)` | 选中背景 |
| `--jy-selected-text` | `var(--jy-brand-700)` | `var(--jy-brand-700)` | 选中文字 |

## 4. 语义色

| Token | 浅色 | 深色 | 用途 |
|---|---|---|---|
**R1-01：图形色与文本前景色分离。** 下列 `--jy-success/warning/danger/info` 仅用于**非文本图形**（边框、图标、色块、进度条）；作为**文字**必须使用对应的 `-text` 前景 Token（已按 WCAG AA 4.5:1 调校）。

| 图形色 Token | 浅色 | 深色 | 用途（非文本） |
|---|---|---|---|
| `--jy-success` | `#2f8f5b` | `#5bbf8a` | 成功：边框/图标/色块 |
| `--jy-warning` | `#b7791f` | `#e0a94a` | 警告：边框/图标/色块 |
| `--jy-danger` | `#c0392b` | `#e06c5f` | 错误：边框/图标/色块 |
| `--jy-info` | `#2b6cb0` | `#63a8e5` | 信息：边框/图标/色块 |

| 文本前景 Token | 浅色 | 深色 | 用途（文字，AA≥4.5） |
|---|---|---|---|
| `--jy-success-text` | `#277a4b` | `#5bbf8a` | 成功文字 / Badge / Toast（浅 5.29/4.71:1） |
| `--jy-warning-text` | `#966314` | `#e0a94a` | 警告文字（浅 5.13/4.58:1） |
| `--jy-danger-text` | `#c0392b` | `#e06c5f` | 错误文字（浅 5.44/4.85:1） |
| `--jy-info-text` | `#2b6cb0` | `#63a8e5` | 信息文字（浅 5.42/4.83:1） |
| `--jy-danger-foreground` | `#ffffff` | `#0e1120` | 危险按钮文字（浅 5.44:1 / 深 5.79:1；主题适配，非硬编码 white） |

另新增 token 级别名 `--jy-brand-strong`（=`--jy-brand-600`）、`--jy-brand-soft`（=`--jy-brand-50`），供 Badge 品牌文字等引用。

## 5. 字体 / 圆角 / 阴影 / 动效

| 类别 | Token | 值 |
|---|---|---|
| 字体 | `--jy-font-sans` | Segoe UI, Microsoft YaHei UI, PingFang SC, Noto Sans CJK SC, system-ui, sans-serif |
| 字体 | `--jy-font-mono` | Cascadia Code, SFMono-Regular, Consolas, Liberation Mono, monospace |
| 圆角 | `--jy-radius-sm/md/lg` | 4px / 6px / 8px；pill 999px |
| 边框 | `--jy-border-w` | 1px |
| 阴影 | `--jy-shadow-1/2/3` | 轻悬浮 / 弹层 / 模态（深色主题值更深） |
| 动效 | `--jy-dur-fast/base` | 120ms / 180ms；`--jy-ease` cubic-bezier(.2,.7,.3,1) |

## 6. Tailwind v4 映射（@theme inline）

语义 Token 通过 `@theme inline` 映射为工具类，组件统一使用：

- 背景：`bg-jy-bg`、`bg-jy-surface`、`bg-jy-surface-2`、`bg-jy-surface-3`
- 文本：`text-jy-text`、`text-jy-text-secondary`、`text-jy-text-muted`、`text-jy-text-disabled`、`text-jy-text-on-brand`
- 边框：`border-jy-border`、`border-jy-border-strong`
- 品牌：`bg-jy-brand`、`bg-jy-brand-strong`、`bg-jy-brand-soft`、`text-jy-brand`
- 语义图形色：`border-jy-success/warning/danger/info`、`bg-jy-brand`、`text-jy-brand`（品牌）
- 语义文本前景：`text-jy-success-text/warning-text/danger-text/info-text`（任何文字在表面上的用法）
- 危险按钮：`text-jy-danger-foreground`（主题适配）
- 圆角：`rounded-jy-sm/md/lg`
- 阴影：`shadow-jy-1/2/3`
- 字体：`font-jy-sans`、`font-jy-mono`

数字排版用 `.jy-num`（tabular-nums + mono）。

## 6b. 尺度 Token 单一来源（R1-04）

`tokens.css` 的 `:root` 现在是所有视觉值的单一来源，除颜色外还包括：

| 类别 | Token | 值 / 用途 |
|---|---|---|
| 字号 | `--jy-fs-2xs/xs/sm/base/lg/xl/2xl` | 10/11/12/14/16/18/24px；`text-jy-2xs`…`text-jy-2xl` 工具类 |
| 行高 | `--jy-lh-tight/normal` | 1.25 / 1.5；body 用 normal |
| 间距 | `--jy-space-1/2/3/4/5/6/8` | 4/8/12/16/20/24/32px |
| 控件高度 | `--jy-h-control-sm/md/lg` | 28/32/36px |
| 图标 | `--jy-icon-sm/md/lg` | 14/16/20px |
| 圆角/边框/阴影/动效 | 见 §5 | 4/6/8px、1px、三级、120/180ms |
| 层级 | `--jy-z-sticky/dropdown/overlay/dialog/toast` | 30/40/50/60/70；`@utility z-jy-*` |
| 布局 | `--jy-content-max`、`--jy-shell-demo-h`、`--jy-switch-knob-x` | 1200/420/18px；`@utility max-w-jy-content` 等 |

**分层规则（方案 A 为主、明确允许的 Tailwind 核心尺度）**：
- JY-OS 自有语义 Token（`--jy-*`）覆盖所有颜色、品牌尺寸、字号、行高、间距、层级、控件高度、图标尺寸、动效。
- 基础组件**不得**出现 `text-[10px]`、`z-[70]` 等任意像素值：R1-04 已全部替换为 Token 类或 `@utility` 类（Gallery/组件中任意值计数为 0）。
- Tailwind 核心尺度（如 `gap-3`、`px-2.5`、`size-4`、`text-sm`）仅在等价于 `--jy-space-*`/`--jy-icon-*`/`--jy-fs-*` 时使用；新增尺寸优先补 `--jy-*` Token。
- `max-w-jy-content` / `h-jy-shell-demo` / `left-jy-switch-on` / `z-jy-*` 由 `@utility` 显式定义并引用 `--jy-*` 变量（Tailwind v4 的 `@theme` 不为 z-index 提供命名空间）。

## 7. 主题切换映射规则

- 根 `<html>` 无 `.dark` → 浅色（`:root` 值）。
- 根 `<html class="dark">` → 深色（`.dark` 覆盖同名 Token）。
- 组件**不感知主题**，只引用语义 Token；切换主题即切换整套值。
- 深色不是反转：表面四级、边框两级、文本四级、语义色、阴影均单独定义并被 Gallery 双主题截图校验。
