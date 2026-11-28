# JY-OS

Windows 桌面端 AI 创作与智能工作操作平台。

## 项目定位

本地优先、模块化、可扩展、低额外运营成本的 AI 创作与智能工作平台。
这是**全新独立项目**，不是 JY-Canvas 的代码改造项目；JY-Canvas 仅作为业务经验参考。

- 项目负责人 / 总架构师：ChatGPT
- 当前阶段：Stage 1 — 正式产品开发（UI-01 工作台外壳）
- 产品目标形态：Windows 桌面软件
- 正式 Electron 应用入口：`apps/desktop/`（唯一正式产品目录）

## 当前状态（重要）

截至 2026-11-28：

- WP-01：Electron 技术验证原型，已验收，**冻结**
- UI-00：设计系统 v0.1，已通过阶段验收；原型位于 `prototypes/ui-design-system/`，**冻结**（仅作规范与组件参考）
- APP-00：正式 Electron 应用骨架，已通过 CONDITIONAL PASS；入口 `apps/desktop/`
- UI-01：当前执行阶段（正式桌面工作台外壳）
- WP-02～WP-05：尚未授权

请勿把 `prototypes/` 中的验证原型当作产品代码；正式运行时代码仅位于 `apps/desktop/`。

## 治理文档入口

项目基线文档位于 `docs/project-governance/`：

- `JY-OS-新一代技术架构总设计书-v0.1.md` — 架构基线提案
- `JY-OS-产品布局与工程规范基线-v0.1.md` — 产品布局与工程规范
- `JY-OS-Stage0-AI执行任务书-v0.1.md` — Stage 0 工作包与验收标准
- `JY-OS-基线勘误与统一编号说明-v0.1.md` — Stage / WP 编号与节点测试档位统一说明

负责人审查裁决不在仓库内时，以负责人提供的原件为准；本项目只保留已授权的 v0.1 基线与勘误说明。

## Stage 0 文档入口

- `docs/architecture/stage0/initial-project-audit.md` — 初始审计报告
- `docs/architecture/stage0/technology-research.md` — 技术调研
- `docs/architecture/stage0/dependency-license-inventory.md` — 依赖与许可证清单
- `docs/architecture/stage0/compatibility-matrix.md` — 版本兼容矩阵
- `docs/architecture/stage0/wp00-decision-proposals.md` — WP-00 决策建议

## 基本原则（摘自已批准基线）

Local-first、Modular monolith、Process isolation、Pluggable capabilities、
Secure by default、Observable and recoverable、Performance budgets。

完整规则以 `AGENTS.md` 与 `docs/project-governance/` 为准。
