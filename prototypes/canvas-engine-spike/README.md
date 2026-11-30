# JY-OS Canvas Engine Spike（UI-04-TECH / R1）

> 本目录是独立技术验证原型，不是正式产品代码，不冻结候选引擎。

## 已确认的产品交互方向

同一张画布同时支持自由创作与可选关系：

- Text、Image、Reference、ModelTask、Output、Group 六种节点可以自由摆放；节点没有连线也能独立使用。
- Group 是空间容器，不是流程步骤，不会强制内部节点连线或自动布局。
- 连线只表达输入/任务结果关系，不触发工作流，不调用 Provider。
- Mock Task 只改变本地状态，不访问网络、不产生费用。

## 三条候选路线

- **A — @xyflow/react**：React Flow 管理节点、端口、关系边、视口、拖动、多选和框选；DOM 节点支持文本编辑和键盘焦点。
- **B — PixiJS**：PixiJS WebGL 绘制节点、SVG 图片纹理与关系线；自定义画布平移/滚轮缩放、拖动、框选和端口交互。文本通过 DOM 编辑器，键盘选择可见节点通过节点选择器。
- **C — DOM + PixiJS**：PixiJS 绘制网格和关系线，DOM/React 绘制节点、图片、输入控件、端口和焦点；节点拖动、多选、框选、缩放与平移由共享领域 Store 驱动。

A/B/C 共享 `src/domain/model.ts` 的领域数据、Fixture、连接校验和 `src/domain/store.ts` 的最小操作/历史机制。React Flow Node、Pixi DisplayObject 和 DOM 元素均不是持久化模型。三路线使用相同的节点数据、坐标、端口 ID、关系校验与快照结构。

## 固定数据集与准确配额

Seed：`20261130`。强制节点档位：100、500、1000；可选 3000 未列入强制验收。

Fixture 使用最大余数法分配节点配额，每个档位总数严格等于指定节点数。下表为 mixed 场景：

| 节点类型 | 100 | 500 | 1000 |
|---|---:|---:|---:|
| Group | 8 | 40 | 80 |
| Text | 18 | 90 | 180 |
| Image | 20 | 100 | 200 |
| Reference | 16 | 80 | 160 |
| ModelTask | 19 | 95 | 190 |
| Output | 19 | 95 | 190 |
| **总计** | **100** | **500** | **1000** |

media-dense 场景将 Image + Reference 配额提高到 60%；mixed 为 36%。四张仓库内合成 SVG 位于 `public/assets/swatch-*.svg`。Pixi 路线将这些 SVG 加载为真实 Pixi 纹理，不用纯色矩形替代图片素材。

场景：`free`、`relationship`、`media-dense`、`mixed`。

## 领域操作范围

- 端口类型：内容输入与任务结果输入；支持 Text/Image/Reference → ModelTask → Output。
- 连接校验：拒绝端口类型不兼容、重复、自连接及形成循环的关系。
- 语义操作：新增、移动、尺寸调整、删除、连接、断开、文本编辑、Mock Task 状态推进均写回 CanvasDocument。
- 拖动和尺寸调整使用手势事务；连续 pointermove 合并为一个 Undo 项。
- 每个文档以 ID 作为 localStorage 快照键，300ms 防抖保存；另有 active-document 指针记录最后活动文档。启动时先读取该指针，恢复节点数量/场景与对应快照，再完整 rehydrate 节点、边和视口。可导出 JSON，也可导入兼容的 CanvasDocument。
- 键盘：DOM 节点有可见 focus ring；Enter/Space 选中焦点节点；Delete 删除所选；Ctrl+Z/Ctrl+Y 撤销/重做。Pixi 另提供当前可见节点的键盘选择器。Group 的可拖动命中区域限于标题栏，容器背景不会遮挡画布空白区域的框选和视口操作。

## 工具链与锁文件

本隔离包使用自己的 `package.json` 和 `pnpm-lock.yaml`，不参与仓库根 workspace，也不修改 `apps/desktop` 依赖。

| 工具 | 版本 |
|---|---:|
| Node.js | 22.16.0 |
| pnpm | 12.23.0 |
| @xyflow/react | 13.0.3 |
| pixi.js | 8.23.0 |
| React / React DOM | 19.3.1 |
| Vite | 8.3.8 |
| TypeScript | 7.0.2 |
| Vitest | 5.1.2 |
| Playwright | 1.65.1 |
| oxlint | 1.95.0 |

候选依赖均为稳定版本；许可证快照：@xyflow/react、pixi.js、React、Vite、Vitest、oxlint 为 MIT；TypeScript 与 Playwright 为 Apache-2.0。依赖和许可证只用于这次技术验证，不代表正式产品依赖决策。

## Windows 本机验证

前置要求：Node.js 22.12+（建议 22.16.0）及 Corepack；需要可访问 npm Registry 和 Playwright Chromium 下载源。脚本不会安装 Node、系统工具链或扫描磁盘。

双击：

`运行画布技术验证.bat`

入口使用 frozen lockfile 安装，不在运行时重算依赖：

```powershell
corepack pnpm install --frozen-lockfile
corepack pnpm exec playwright install chromium
corepack pnpm exec node scripts/run-validation.mjs
```

入口先创建反馈文件，再执行环境检查；在 Node/Corepack 检查、冻结安装、浏览器安装或任一测试步骤失败时，都会写入失败阶段、Exit Code 和未运行状态：

`UI-04-TECH-R1-本机测试反馈.txt`

完整执行日志和 JSON 在 `artifacts/`：

- `artifacts/ui04-tech-run.json`
- `artifacts/ui04-tech-run.log`
- `artifacts/ui04-tech-performance.json`（Playwright 成功生成时）

脚本会继续执行 Typecheck、Lint、Vitest、Build、Playwright，不会因其中一个失败而跳过后续检查；未执行的步骤保留 NOT RUN/失败状态。

## Windows GitHub Actions

工作流：`.github/workflows/ui04-tech-canvas-engine-validation.yml`

关键顺序：先 `pnpm/action-setup@v4` 安装固定 pnpm，再由 `actions/setup-node@v4` 配置 pnpm 缓存，最后执行 `pnpm install --frozen-lockfile`。每次 run 上传 lockfile、测试 JSON/日志、Playwright 报告、trace、截图及失败反馈文件。Typecheck/Lint/Vitest/Build/Playwright 在前序命令失败后仍会尽可能独立执行；汇总步骤最终令工作流按真实结果成功或失败。Workflow 还会实际调用中文 BAT 一键入口，并单独用显式 `--self-test-failure` 参数验证失败分支反馈文件。

## 指标解释与限制

性能 JSON 对每个引擎 × 节点规模 × 场景单独重置采样缓冲，记录 100/500/1000 档的节点配额、Fixture Hash、Runner 浏览器环境、页面规模切换耗时、原始 Frame Time 间隔数组、P50/P95、>33.3ms 长帧数、帧样本数，以及“输入事件到下一 requestAnimationFrame”的响应近似值。每个采样窗口会执行一次真实空白画布点击以采集交互样本。

这些 JS 指标不是物理输入到显示器发光延迟，也不等价于独立操作系统进程 CPU/内存采样。单次 Hosted Runner 运行的数据只用于复现实验和识别问题，不能直接当作真实设备长期性能承诺。GPU 利用率、显存和进程级 CPU/内存如果没有可靠系统采集器，必须标记 NOT AVAILABLE。GitHub Hosted Runner 性能数据不能替代负责人 R1 参考机实测。

## 许可证和安全边界

- 没有真实 Provider、模型 API、中转站、MCP Server、数据库或用户密钥。
- 不会触发远程生成、不产生真实付费请求、不执行整张工作流。
- 不使用 Electron，因此本原型不建立 IPC、preload 或正式应用数据通道。
- 不允许 `apps/desktop` import 本目录源码；本原型不会成为正式产品运行时依赖。
