# UI-04-TECH Canvas Engine 技术验证报告

- 日期：2026-11-30
- 基线：e9c4b1f2f9b973c8cada890ad253145f92e33493
- 目标分支：spike/ui-04-tech-canvas-engine-validation
- 状态：部分完成；未完成候选路线功能对等及真实自动化验证
- 性质：隔离技术验证原型，不是正式产品实现，不冻结技术决策

## 1. 产品交互模型
遵循负责人确认的 C：自由创作基础 + 可选节点关系增强。所有节点可独立存在、自由组织；连线仅表达输入/引用/任务关系，不执行工作流。Fixture 包含 Text、Image、Reference、ModelTask、Output、Group。Mock Task 只推进本地状态，不访问 Provider。

## 2. A/B/C 实现矩阵
状态：IMPLEMENTED=源码有实现；PARTIAL=部分实现；NOT VERIFIED=没有运行证据。

| 能力 | A @xyflow/react | B PixiJS | C DOM + PixiJS |
|---|---|---|---|
| 共享领域模型/Fixture | 是 | 是 | 是 |
| 自由节点独立存在 | 是 | 是 | 是 |
| 视口平移缩放 | React Flow | 面板控制 | 面板控制 |
| 节点拖动 | React Flow | Pointer 部分实现 | 未实现 |
| 单选 | 是 | Pointer | DOM Pointer |
| 多选/框选 | 部分/React Flow | 未实现 | 未实现 |
| 六种节点呈现 | Group 当前过滤 | 图元 | Group 图元 |
| 文本编辑 | DOM | 未实现 | DOM |
| 图片素材 | SVG 预览 | 颜色占位图元 | SVG 预览 |
| Group 容器 | 未完整呈现 | 图元 | Pixi 背景图元 |
| 端口连接/删除 | React Flow Handle | 未实现 | 未实现 |
| 类型/重复/自连接/循环校验 | 共享领域函数 | 共享领域函数 | 共享领域函数 |
| Undo/Redo | 共享 Store，有限 | 共享 Store，有限 | 共享 Store，有限 |
| Mock Task 操作 | DOM 按钮 | 缺少操作按钮 | DOM 按钮 |
| JSON 导出 | 共享领域快照 | 共享领域快照 | 共享领域快照 |
| localStorage 快照 | 是 | 是 | 是 |
| 键盘焦点 | DOM | 未验证 | DOM 部分可用 |

**结论：三路线尚未达到任务书要求的完整功能对等。** B 缺少真实图片纹理、完整视口手势、多选/框选、端口连接和删除；C 缺少节点拖动及端口连线；A 的 Group 呈现不完整。当前不能称为完整三路线对比测试。

## 3. 共享模型与 Fixture
源码：prototypes/canvas-engine-spike/src/domain/model.ts、store.ts。结构包含 CanvasDocument、CanvasNode、CanvasEdge、Port、CanvasViewport、SelectionState、schemaVersion、Asset ID、Mock Task ID。固定 seed=20261130；档位 100/500/1000；场景 free、relationship、media-dense、mixed。素材为本目录四张合成 SVG。生成器确定性，但节点类型并非严格等比例配额，最后一组可能缺少部分类型。

## 4. 依赖和许可证快照
截至 2026-11-30，npm 元数据核对：
| 包 | 版本 | 许可证 | 用途 |
|---|---:|---|---|
| @xyflow/react | 13.0.3 | MIT | A |
| pixi.js | 8.23.0 | MIT | B/C |
| react / react-dom | 19.3.1 | MIT | UI |
| vite | 8.3.8 | MIT | 构建 |
| typescript | 7.0.2 | Apache-2.0 | 类型检查 |
| vitest | 5.1.2 | MIT | 单测 |
| @playwright/test | 1.65.1 | Apache-2.0 | E2E |
| oxlint | 1.95.0 | MIT | Lint |

来源：[@xyflow/react npm](https://www.npmjs.com/package/%40xyflow/react)、[pixi.js npm](https://www.npmjs.com/package/pixi.js)、[@playwright/test npm](https://www.npmjs.com/package/%40playwright/test)、[vitest npm](https://www.npmjs.com/package/vitest)。

**重要：当前 pnpm-lock.yaml 只有格式骨架和空 importers，不是完整解析锁文件。** CI/Windows 入口使用 --no-frozen-lockfile 尝试生成解析结果，但没有实际安装证据。依赖安装和锁文件完整性均 NOT VERIFIED，需先生成并提交真实锁文件。

## 5. 自动化测试与云端执行
新增 Vitest 领域测试，覆盖固定 seed、100/500/1000 数量、free 场景无边、连线约束。新增 Playwright 测试，尝试切换 A/B/C 并覆盖 100/500/1000 和共享新增/撤销/重做/导出。新增 Windows GitHub Actions workflow，执行安装、typecheck、lint、unit、build、Playwright 和 artifact 上传。

| 项目 | 状态 | 说明 |
|---|---|---|
| 任务书/AGENTS 读取 | PASS | 完整远程读取 |
| 基线分支关系 | PASS | merge-base 为指定基线 |
| npm 版本/许可证元数据 | PASS | 官方元数据核对 |
| pnpm install | NOT RUN | 当前执行环境无项目工作副本/依赖 |
| typecheck / lint | NOT RUN | 未执行 |
| Vitest / build / Playwright | NOT RUN | 未执行 |
| GitHub Actions | NOT VERIFIED | 未取得 run/job/artifact 记录 |
| R1 本机 | NOT RUN | 未取得实机反馈 |

## 6. 性能方案和结果
界面采样代码包含 requestAnimationFrame 间隔、P50/P95、>33.3ms 长帧计数、节点/边/渲染对象数；未执行前不能作为性能证据。100/500/1000 强制档和 3000 可选档目前全部 NOT RUN。

后续每路线每档至少采集 30 次：首次载入、平移/缩放、单/多节点拖动、框选、文本编辑、图片预览、连线/删除/非法连接、Undo/Redo、Mock Task、导出重载和 5 分钟持续视口移动。记录输入到绘制延迟、Frame Time、P50/P95、长帧比例、CPU、进程内存、加载/导出耗时、可见/渲染对象数。GPU/显存无法可靠读取时 NOT AVAILABLE，不估算。

## 7. 键盘/焦点和复杂度
A 可利用 React Flow 原生交互，但仍需验证自定义节点键盘和屏幕阅读器。B 的 Pixi 图元不等同 DOM 控件，焦点、文本输入和无障碍需要自行建设。C 保留 DOM 表单/焦点，但增加 DOM/Pixi 坐标、事件、层级同步成本。以上是源码分析，不是辅助技术实测。

## 8. 推荐与置信度
**当前不建议冻结任何引擎，决策置信度低。** A 可能最快达到编辑器交互，但需测 DOM/React 更新成本；B 视觉场景控制力强，但交互/无障碍成本最高；C 结合两层能力，但同步复杂度可能抵消性能收益。先补齐三路线对等功能、真实锁文件、Windows CI 和 R1 统一实测后再裁决。

## 9. 未采集指标
GPU/显存 NOT AVAILABLE；CPU/内存、输入延迟、帧时间、图片解码/纹理、所有节点档位性能 NOT RUN；Windows Runner 与 R1 对照 NOT VERIFIED。

## 10. 安全和边界
本原型是 Vite 浏览器应用，不使用 Electron，不创建 IPC。未接真实模型、Provider、MCP、中转站、密钥或付费服务。素材为合成 SVG。未 import 到 apps/desktop，未修改正式应用依赖、冻结原型、治理文件或 main。

## 11. 后续建议
1. 生成并提交真实 pnpm lockfile。
2. 补齐 B/C 真实素材纹理、平移/缩放、拖动、多选/框选、端口连接/删除、Undo/Redo；补齐 A Group。
3. 三路线采用同一 Playwright 操作脚本和每档 30 次性能采样。
4. 运行 Windows Hosted Runner 全套检查并保存 artifacts。
5. 负责人通过中文一键入口在 R1 实机集中测试。
6. 独立 QA 复核后由负责人裁决。

本报告不宣称正式 Canvas 已实现，也不冻结任何候选引擎。
