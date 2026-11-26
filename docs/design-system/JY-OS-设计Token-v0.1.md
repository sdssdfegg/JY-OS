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
| `--jy-text-muted` | `#8a929f` | `#7d8796` | 辅助/占位文本 |
| `--jy-text-disabled` | `#b3b9c3` | `#5c6573` | 禁用文本 |
| `--jy-text-on-brand` | `#ffffff` | `#0e1120` | 主色底上的文字 |
| `--jy-focus-ring` | `#4f5bd5` | `#8b95f0` | 焦点环 |
| `--jy-selected-bg` | `var(--jy-brand-50)` | `var(--jy-brand-100)` | 选中背景 |
| `--jy-selected-text` | `var(--jy-brand-700)` | `var(--jy-brand-700)` | 选中文字 |

## 4. 语义色

| Token | 浅色 | 深色 | 用途 |
|---|---|---|---|
| `--jy-success` | `#2f8f5b` | `#5bbf8a` | 成功 |
| `--jy-warning` | `#b7791f` | `#e0a94a` | 警告 |
| `--jy-danger` | `#c0392b` | `#e06c5f` | 错误/危险 |
| `--jy-info` | `#2b6cb0` | `#63a8e5` | 信息 |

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
- 语义：`text-jy-success/warning/danger/info`
- 圆角：`rounded-jy-sm/md/lg`
- 阴影：`shadow-jy-1/2/3`
- 字体：`font-jy-sans`、`font-jy-mono`

数字排版用 `.jy-num`（tabular-nums + mono）。

## 7. 主题切换映射规则

- 根 `<html>` 无 `.dark` → 浅色（`:root` 值）。
- 根 `<html class="dark">` → 深色（`.dark` 覆盖同名 Token）。
- 组件**不感知主题**，只引用语义 Token；切换主题即切换整套值。
- 深色不是反转：表面四级、边框两级、文本四级、语义色、阴影均单独定义并被 Gallery 双主题截图校验。
