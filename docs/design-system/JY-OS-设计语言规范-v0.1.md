# JY-OS 设计语言规范 v0.1

- 日期：2026-11-26
- 状态：UI-00 隔离原型验证稿（非最终产品 UI）
- 单一 Token 来源：`prototypes/ui-design-system/src/styles/tokens.css`
- 配套：Token 清单、组件使用规范、ADR-UI-001

## 1. 设计原则与视觉关键词

关键词：**专业、克制、现代、清晰、有工具感**。JY-OS 是 Windows 桌面端 AI 创作工作站，界面服务于长时间、高密度创作任务，内容和工作区优先，装饰退后。

原则：
1. **内容优先**：中央工作区是主角；导航/面板是可收起的支撑结构，不常驻抢占空间。
2. **层级靠中性色与间距**：用表面层级、分隔线、排版层级建立结构，而非彩色卡片或阴影堆叠。
3. **主色稀有**：品牌主色只用于主操作、选中态、进度与少量识别，避免大面积高饱和。
4. **一致密度**：信息密度适中偏高；按钮、输入、行高、间距全产品统一，由 Token 驱动。
5. **明确反馈**：Hover / Pressed / Focused / Selected / Disabled / Loading / Empty / Error / Success 状态必须可见且一致。
6. **键盘等价**：所有交互可键盘完成；焦点始终可见、顺序可预测。

避免：默认 shadcn 模板观感、玻璃拟态、大面积渐变、无意义大圆角、万物卡片化、过多阴影、emoji 代替图标、每页一套规则。

## 2. 色彩与主题

完整 Token 见《JY-OS-设计Token-v0.1.md》。要点：

- 中性表面为冷石墨色阶（`--jy-bg` → `surface` → `surface-2` → `surface-3`），借边框而非阴影划分层级。
- 品牌主色为克制的 ink-indigo（`--jy-brand-500`）；深色主题下提亮为可辨识的浅靛（同 token 不同值）。
- 语义色成功/警告/错误/信息各有浅深两套值；深色主题重新调校对比度，不是简单反转。
- **R1-01 图形色与文本色分离**：`--jy-success/warning/danger/info` 只用于非文本图形（边框、图标、色块、进度）；作为文字必须使用 `--jy-*-text` 前景 Token（按 AA 4.5:1 调校）。危险按钮用主题适配的 `--jy-danger-foreground`，不硬编码白色。
- **浅色为默认**；`.dark` 类切换；未来可接"跟随系统"（本轮原型提供手动切换以便验证）。
- 选中态 `--jy-selected-bg/text`、焦点环 `--jy-focus-ring` 为独立 Token，语义清晰。

## 3. 字体与排版

- 字体族：系统栈 `"Segoe UI", "Microsoft YaHei UI", "PingFang SC", "Noto Sans CJK SC", system-ui, sans-serif`；不下载字体文件（许可证/体积/离线需单独评估）。
- 等宽/数字：`"Cascadia Code", Consolas, monospace`，数字用 `font-variant-numeric: tabular-nums`（`.jy-num`）。
- 字号层级（建议）：页面标题 24/28、区块标题 16/18、正文 14、辅助 12/13；字重 400/500/600；行高正文 1.5、标题 1.25。
- 中文与英文共用同一字体栈，避免中英字体不一致。

## 4. 尺寸、间距、圆角、边框、阴影、层级

- 控件高度：sm 28、md 32、lg 36 px（工具感密度）。
- 间距尺度：4 / 8 / 12 / 16 / 20 / 24 / 32 px（Tailwind `spacing` 派生，不在组件内写死魔数）。
- 图标尺寸：14 / 16 / 18 / 20 px，统一线性笔画（lucide）。
- 圆角：sm 4 / md 6 / lg 8 px；pill 用于 Badge/状态点。工具感取小圆角，不用大圆角卡片。
- 边框宽度：1px（`--jy-border-w`）；强边框用于强调分隔。
- 阴影三级：1 轻微悬浮、2 弹层、3 模态；深色主题阴影更深。
- z-index 层级（Token）：`--jy-z-sticky/dropdown/overlay/dialog/toast` = 30/40/50/60/70（`@utility z-jy-*`，非硬编码数字）。
- R1-04：字号、行高、间距、控件高度、图标尺寸、z-index、内容宽度均已纳入 `tokens.css` 单一来源；基础组件不得出现任意像素值，详见《JY-OS-设计Token-v0.1.md》§6b。

## 5. 布局与窗口行为

参考框架（本轮仅规范与展示，不实现业务页）：

- 左侧主导航：展开 232px、折叠 64px；可折叠。
- 顶部工作区/操作区：当前项目/工作空间、搜索、任务状态、用户菜单。
- 中央主工作区：承载具体 App 界面；可带二级左侧工具区。
- 右侧属性/上下文面板：**按需出现**，可关闭，不强制常驻。
- 底部状态区：按需显示后台任务数等，不做永久大状态栏。

> **R1-05 状态区分**：以上为**设计规则**（UI-01 及后续产品页面必须遵循）。当前 UI-00 Gallery 的「应用骨架示意」只展示静态布局：右侧面板在窄视口隐藏、左导航不可折叠、顶部折叠/通知为**非交互示意元素**（已加 title 标注），**未实现**面板关闭与导航折叠交互。不得把 Gallery 示意误读为已实现的产品行为。

窗口：桌面最小尺寸建议 1024×640；常见 1366×768 与 1920×1080 均需可用。主要布局用弹性约束（flex/grid + min/max），不按单一截图写死；窄视口下右侧面板收起、导航可折叠。

## 6. 状态规则（全组件一致）

| 状态 | 规则 |
|---|---|
| Hover | 背景提升一级（surface→surface-2），无位移；可点击元素 cursor pointer |
| Pressed | 背景再降一级或主色加深；无夸张缩放 |
| Focused | `:focus-visible` 2px 焦点环 + offset；键盘触发才显示 |
| Selected | 主色浅底 + 主色文字（`--jy-selected-bg/text`），可配左侧色条 |
| Disabled | 文本 `--jy-text-disabled`，不可点击、无 hover 反馈 |
| Loading | 禁用交互 + 旋转指示器；保留控件宽度避免跳动 |
| Empty | 清晰空状态文案 + 可选引导操作，不用空白页 |
| Error | 语义红边框/文字 + 可理解错误信息与恢复建议 |
| Success | 语义绿，短暂反馈（Toast）或行内状态 |

## 7. 动效

- 时长：fast 120ms（hover/focus）、base 180ms（展开/切换）；缓动 `cubic-bezier(0.2,0.7,0.3,1)`。
- 仅动 opacity/transform/background-color，不做布局抖动动画。
- `prefers-reduced-motion: reduce` 下所有过渡降到 0.01ms（已在 tokens.css 实现）。

## 8. 可访问性与键盘

- 所有交互元素可通过 Tab 到达，顺序与视觉顺序一致；焦点不丢失、不陷入陷阱（Dialog 除外，需正确陷阱并在关闭后归还焦点）。
- 对比度：所有作为**普通文本**的前景/背景组合满足 WCAG AA 4.5:1（大字号 ≥3:1 需明确标注字号/场景）；禁用态按 WCAG 1.4.3 非活动组件豁免。`--jy-text-muted` 是普通辅助文本，**不得**误标为 disabled 规避对比度。可复现审计：`prototypes/ui-design-system/scripts/audit-contrast.mjs`（未达标返回非零退出码；证据见 `docs/evidence/ui-00-r1-contrast-after.txt`）。深色主题单独校验，不套用浅色值。
- 图标按钮必须有 `aria-label`；表单控件有关联 label。
- Dialog / Menu / Select 的 Escape 关闭、焦点进入与返回行为由 Base UI 原语保证，Gallery 中实测记录（见 handoff）。
- 不使用 color 作为唯一信息载体（状态同时有文字/图标）。
