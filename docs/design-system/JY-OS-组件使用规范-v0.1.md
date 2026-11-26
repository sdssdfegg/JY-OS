# JY-OS 组件使用规范 v0.1

- 日期：2026-11-26
- 实现位置：`prototypes/ui-design-system/src/components/ui/`（源码可拥有，基于 Base UI 原语 + JY-OS Token）
- 原则：组件只读 Token、不写死颜色；每个组件提供一致的 size / 状态 / 键盘契约。

## 通用约定

- 尺寸：控件 sm 28 / md 32 / lg 36 px，同族组件一致。
- 状态：Hover / Pressed / Focused / Selected / Disabled / Loading / Empty / Error / Success 按设计语言规范 §6。
- 图标：lucide-react，线性、尺寸 14/16/18/20；图标按钮必须 `aria-label`。
- 组合：优先用组件原有变体组合，不在业务里重写样式；需要新 Token 时先更新设计系统。

## 组件清单

| 组件 | 何时使用 | 何时不用 | 变体 / 状态 | 键盘与焦点 |
|---|---|---|---|---|
| Button | 触发立即动作（提交、确认、打开） | 纯导航用文字链接；不要一排多个主按钮 | primary / secondary / ghost / danger；size sm/md/lg；disabled / loading + icon | Enter/Space 触发；focus-visible 焦点环；loading 禁交互 |
| IconButton | 紧凑工具条动作 | 无文本说明且非通用图标时 | 继承 Button；必须 aria-label | 同 Button |
| Input | 单行文本输入 | 多行用 Textarea；选择用 Select | default / error / disabled；可带前后缀图标 | Tab 到达；label 关联；error 有 aria-invalid |
| Textarea | 多行文本（描述、提示词） | 单行用 Input | 同 Input；固定最小高度可拉伸 | 同 Input |
| Select | 有限选项单选 | 选项 >20 或需搜索用 Combobox（未来） | 当前 Gallery：default / hint / error；选项含选中态。**disabled 为未来能力，当前 SelectField 的 Props 未提供，未实现**。**不承诺 typeahead**（按字母跳转）；需要搜索型选择时单独设计 Combobox | Base UI：鼠标/键盘打开；Escape 关闭；焦点返回触发点 |
| Checkbox | 二元布尔、可多选列表 | 互斥用 Radio/Switch | 当前 Gallery：checked / unchecked / disabled。**indeterminate 为未来能力，当前 Checkbox Props 未提供，未实现** | Space 切换；label 可点 |
| Switch | 即时生效的开关（设置项） | 需要提交确认的动作用 Checkbox | on / off / disabled | Space 切换；role=switch |
| Tabs | 同级内容切换（少量） | 步骤流程用 Stepper（未来） | 下划线/胶囊；受控 active | ←→ 切换；Home/End；焦点跟随选中 |
| Badge | 状态、计数、轻量标签 | 承载主要操作 | neutral / brand / success / warning / danger；pill | 非交互时不可聚焦 |
| Card / Panel | 组织一组相关信息或工作区区块 | 不要把整页所有内容都卡片化 | header/body/footer；可选交互态 | 交互卡片需可聚焦并有明确 action |
| Tooltip | 图标按钮/缩写补充信息 | 不要把关键信息只放 Tooltip | 延迟显示；跟随触发 | 触发获得焦点时显示；Escape 隐藏；不拦截点击 |
| Dropdown / Menu | 一组操作或次要命令 | 仅 1–2 个动作可直接按钮 | item / separator / disabled / danger item | 键盘打开；↑↓ 导航；Enter 执行；Escape 关闭并归还焦点 |
| Dialog | 需要用户确认/聚焦的短任务 | 复杂多步用 Drawer/Wizard（未来） | title / content / footer；确认/取消 | 焦点进入对话框并陷阱；Escape 关闭；关闭后归还触发点 |
| Toast | 操作结果短暂反馈 | 持久状态用行内 Badge/状态区 | success / error / info / warning；可关闭 | 不抢占焦点；提供可读文本；支持键盘关闭 |
| Progress | 已知进度的长任务 | 未知进度用 Skeleton/Spinner | 百分比 / 不确定态 | role=progressbar + aria-valuenow |
| Skeleton | 数据加载中的形状占位 | 已知进度用 Progress | 文本行 / 矩形 / 圆形 | aria-hidden，不参与焦点 |
| EmptyState | 无数据/无结果 | 加载中用 Skeleton | 图标 + 标题 + 说明 + 可选动作 | 动作按钮可键盘到达 |
| ErrorState | 加载/执行失败 | 表单字段错误用字段内联错误 | 说明 + 重试动作 | 重试按钮可键盘到达 |

## 组合约定

- 表单：label 在上、控件居中、帮助/错误文本在下；错误状态同时改边框色与文案。
- 工具条：IconButton + 分隔 + Dropdown；紧凑但保留 8px 命中间距。
- 工作区骨架：左导航（可折叠）+ 顶部工具区 + 中央工作区 + 可选右属性面板；面板可关，不强制常驻。
- 反馈优先级：阻塞错误用 Dialog，短暂成功/失败用 Toast，行内状态用 Badge/Progress。
- 主题：组件不判断明暗，只消费 Token；新增组件必须在浅/深两套主题下检查边界与文字可读性。

## 键盘与焦点验收（R1-03 原生键盘实测）

证据：`prototypes/ui-design-system/docs/evidence/ui-00-r1b-keyboard.jsonl`（**PASS 20 / PARTIAL 0 / NOT SUPPORTED 1 / FAIL 0**，全部使用 CDP `Input.dispatchKeyEvent` 原生事件，**非** `dispatchEvent(new KeyboardEvent)`）。脚本 `scripts/r1-keyboard.mjs` 可复现；旧 `ui-00-r1-keyboard.jsonl` 已标注 superseded。

| 组件 | 实测行为（动作 → 实测） | 结果 |
|---|---|---|
| Select | Enter 打开（3 选项）、ArrowDown 高亮下一项、Home→首项、End→末项、Enter 确认（`aria-expanded=false`、值更新、焦点回 Trigger）、Escape 关闭并回焦点 | PASS ×8 |
| Select typeahead | 按字母 `d` 未跳转（实测高亮保持原项）；当前 Select **不承诺 typeahead**（NOT SUPPORTED / NOT IN SCOPE） | **NOT SUPPORTED**（不计入功能 PASS） |
| Dialog | Enter 打开焦点进入；**正向 Tab 边界循环**：从最后可聚焦元素（确认删除）按原生 Tab → 焦点回到第一个（关闭按钮），仍在 Dialog 内；**反向 Shift+Tab 边界循环**：从第一个元素按单一 `modifiers=8` 原生 Tab → 焦点回到最后一个（确认删除），仍在 Dialog 内；Escape 关闭并回触发按钮 | PASS ×4 |
| Menu | Enter/Space 均可打开、ArrowDown 移动焦点、Enter 执行并关闭、Escape 关闭 | PASS ×4 |
| Tabs | ArrowRight 切换、End→末项、Home→首项（已配置 `activateOnFocus` 使方向键直接切换） | PASS ×3 |
| Checkbox | 原生 Tab 聚焦可视方框出现靛蓝焦点环（`--tw-ring-color=#4f5bd5`）、Space 切换 checked | PASS ×2 |

说明：Select 关闭后 Base UI 保留 popup 挂载但 `aria-expanded=false`，测试以 `aria-expanded` 为关闭判据，不以 DOM 中 listbox 是否存在判断。
