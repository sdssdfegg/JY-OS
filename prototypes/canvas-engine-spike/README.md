# JY-OS Canvas Engine Spike（UI-04-TECH）

> 独立技术验证原型，绝非正式产品代码。仅用于比较 A/B/C 三条渲染路线。

## 产品交互原则

这是“自由创作基础 + 可选关系增强”的同一张画布。无连线节点是完整内容；连线只表达输入/引用/任务关系，不触发工作流执行。Mock Task 完全离线。

## 三路线

- A：@xyflow/react，React Flow 管理节点、端口、边、缩放和拖动。
- B：PixiJS，PixiJS WebGL 画布负责图元与自定义命中/拖动。
- C：PixiJS 背景/边 + DOM 节点层，DOM 负责文本表单与键盘焦点。

三路线读取相同 src/domain/model.ts Fixture 和共享 Store。切换数据规模/场景后从固定 seed 生成同一份 CanvasDocument。

## 依赖快照（2026-11-30）

| 包 | 版本 | 许可证 | 用途 |
|---|---:|---|---|
| @xyflow/react | 13.0.3 | MIT | A 路线节点/边/视口交互 |
| pixi.js | 8.23.0 | MIT | B/C 路线 WebGL 场景绘制 |
| react / react-dom | 19.3.1 | MIT | 原型 UI 与 DOM 混合节点 |
| vite | 8.3.8 | MIT | 开发与构建 |
| typescript | 7.0.2 | Apache-2.0 | 类型检查 |
| vitest | 5.1.2 | MIT | 领域单元测试 |
| @playwright/test | 1.65.1 | Apache-2.0 | 浏览器 E2E |

依赖仅在本目录管理。没有正式应用 import。本原型不使用 Electron，不需 IPC / preload。

## 运行

需要 Node.js 22.12+ 与 Corepack，推荐 Node 22 LTS。双击 运行画布技术验证.bat 会安装原型依赖、Chromium，并执行验证。

手动启动：

    corepack pnpm install --no-frozen-lockfile
    corepack pnpm dev

浏览器访问 http://127.0.0.1:4173。

## 验证命令

    corepack pnpm typecheck
    corepack pnpm lint
    corepack pnpm test
    corepack pnpm build
    corepack pnpm test:e2e

## 固定数据集

Seed：20261130。强制档：100 / 500 / 1000 节点。场景：free、relationship、media-dense、mixed。节点类型为 Text、Image、Reference、ModelTask、Output、Group。图片是仓库内合成 SVG：public/assets/swatch-*.svg。

## 指标与限制

UI 面板提供实时帧间隔 P50/P95、>33.3ms 长帧计数、节点/连线/渲染对象计数。自动化运行报告保存至 artifacts/。浏览器 JS 不能可靠读取 GPU 显存；该项必须标记 NOT AVAILABLE。GitHub Runner 的结果不等于 R1 本机性能结论。

## 当前原型边界

- 不接真实 Provider、模型 API、MCP、账号、中转站或密钥。
- 不自动执行整张工作流。
- 不把本原型代码接入 apps/desktop。
- 不包含正式持久化服务；当前浏览器 localStorage 是本地验证用快照，不是生产数据库。
- PixiJS 与混合路线的完整框选、连接端口交互、撤销/重做覆盖仍需进一步完善；报告按真实证据标记，不将共享工具栏能力冒充三路线全功能对等。
