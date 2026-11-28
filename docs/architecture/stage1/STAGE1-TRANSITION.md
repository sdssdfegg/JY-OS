# Stage 0 → Stage 1 转换决策记录（UI-01）

- 日期：2026-11-28
- 依据：UI-01 任务书 §12（项目负责人 ChatGPT 授权）
- 性质：新增转换记录，**不修改** `docs/project-governance/` 中任何已冻结的 v0.1 基线文件。

## 决策

1. 项目由 Stage 0（技术验证与架构冻结前准备）正式进入 Stage 1（正式产品开发）。
2. 唯一正式产品目录为 `apps/desktop/`；WP-01 (`prototypes/desktop-shell-spike`) 与 UI-00 (`prototypes/ui-design-system`) 继续冻结，仅作经验与规范参考。
3. UI-00-R1B 设计系统 v0.1 为正式 Renderer 的 Token/组件基线；唯一正式 Token 来源为 `apps/desktop/src/renderer/styles/tokens.css`。
4. Git 管理从"禁止 remote/推送"调整为：功能分支开发，允许推送任务书指定的远程功能分支；禁止直接提交/推送 `main`；禁止未验收合并。

## 锁文件规则修正

原 `AGENTS.md` §6.10 表述"仓库只保留一个正式 lockfile"已不适用于当前结构。修正为：**每个独立 pnpm 项目保留自己的 `pnpm-lock.yaml`**（`apps/desktop` 与两个冻结原型各一份），不得同一项目混用包管理器或产生无意义重复 lockfile，仓库根不设 lockfile。

## 保持不变

- v0.1 架构基线文档只读；
- Electron 安全底线（contextIsolation/sandbox/nodeIntegration false/白名单 IPC/CSP）；
- 工作包授权原则与未授权工作包禁止开发；
- 不得以技术验证原型冒充产品代码。
