# JY-OS WP-00 依赖与许可证清单

- 文档版本：v0.1
- 日期：2026-11-25
- 核对来源：npm registry 元数据（`npm view <pkg> license`）+ 各项目官方文档 / GitHub README
- 证据标注：**[npm]** npm registry 元数据 · **[官方]** 官方文档/仓库声明 · **[待验证]** 需引入前复查
- 性质：**候选清单**，不是已安装清单。本轮未安装任何依赖（除本机既有 npm/corepack）。

---

## 1. 核心候选依赖

| # | 包 | 精确版本 | 许可证 | 用途 | 引入阶段 | 证据 |
|---|---|---|---|---|---|---|
| 1 | electron | 45.5.0 | MIT | 桌面容器 | WP-01 | [npm][官方] |
| 2 | @electron-forge/cli | 8.0.1 | MIT | 构建/打包/安装器 | WP-01 | [npm] |
| 3 | @electron-forge/plugin-vite | 8.0.1 | MIT | Forge + Vite 集成 | WP-01 | [npm][官方] |
| 4 | vite | 8.3.8 | MIT | 开发服务器/构建 | WP-01 | [npm] |
| 5 | @vitejs/plugin-react | 6.3.0 | MIT | React JSX 转译/HMR | WP-01 | [npm] |
| 6 | react | 19.3.1 | MIT | UI 运行时 | WP-01 | [npm] |
| 7 | react-dom | 19.3.1 | MIT | DOM 渲染 | WP-01 | [npm] |
| 8 | typescript | 7.0.2 | Apache-2.0 | 类型检查（首选候选） | WP-00/WP-01 | [npm][官方] |
| 9 | typescript（回退） | 6.0.3 | Apache-2.0 | 类型检查（若 TS7 链路受阻） | 条件性 | [npm][官方] |
| 10 | pnpm | 12.23.0 | MIT | 包管理器（Corepack 锁定） | P0 后 / WP-01 | [npm][官方] |
| 11 | oxlint | 1.95.0 | MIT | Lint（首选，避开 TS7 API 限制） | WP-01 | [npm][官方] |
| 12 | eslint（备选） | 10.15.0 | MIT | Lint（需 typescript-eslint 时受 TS7 限制） | 条件性 | [npm] |
| 13 | vitest | 5.1.2 | MIT | 单元测试 / Mock 验证 | WP-01+ | [npm] |
| 14 | @playwright/test | 1.65.1 | Apache-2.0 | 桌面端到端验证 | WP-01+ | [npm] |
| 15 | zustand | 5.1.0 | MIT | UI 状态（按域拆分） | WP-01+ | [npm] |
| 16 | zod | 4.6.7 | MIT | IPC / 外部数据 Schema 校验 | WP-01+ | [npm] |
| 17 | better-sqlite3 | 13.2.0 | MIT | SQLite 驱动（主候选） | WP-03 | [npm][官方] |
| 18 | @xyflow/react | 13.0.3 | MIT | 节点图画布候选 | WP-02 | [npm][官方] |
| 19 | pixi.js | 8.23.0 | MIT | 高性能 2D 渲染候选 | WP-02 | [npm][官方] |
| 20 | @modelcontextprotocol/sdk | 1.32.2 | MIT | MCP 接口研究（不接真实 Server） | WP-04 | [npm] |

## 2. 对照 / 未采用候选

| 包 | 版本 | 许可证 | 说明 |
|---|---|---|---|
| @tauri-apps/cli | 2.12.6 | Apache-2.0 / MIT（Tauri 核心为 MIT/Apache-2.0 双许可，**[待验证]** 以官方原文为准） | 仅作桌面容器对照，本轮不安装 |
| @electric-sql/pglite | 0.6.0 | Apache-2.0 | 未列为候选（SQLite 已足够本地场景）；记录以备将来 |
| sqlite3 / node-sqlite3 | — | BSD-3-Clause（**[待验证]**） | 不作首选：官方 benchmark 显示慢于 better-sqlite3；异步 API 对 CPU/串行任务无益 [官方] |

---

## 3. 商业使用注意事项

1. **无传染性许可证风险**：核心候选为 MIT / Apache-2.0，未发现 GPL / AGPL / SSPL 依赖 [npm][官方]。这不是法律意见，商业发布前需复查完整依赖树。
2. **React Flow attribution**：xyflow 仓库明确："React Flow, Svelte Flow and Vue Flow are MIT licensed."；"show a small attribution link in the corner of the canvas. If you remove it, we ask you to subscribe ... This is a support expectation, not a legal requirement" [官方]。**决策点**：保留 attribution 或订阅 Pro，由负责人决定。
3. **TypeScript 许可变更**：TS 7.0.2 在 npm 元数据中为 Apache-2.0（与 TS 5.x/6.x 相同）[npm]；官方博客未在本轮核对中声明许可变化，引入前复查 LICENSE 文件。
4. **第三方组件声明**：Electron 捆绑 Chromium 等组件，各带自身许可证；Forge 打包需保留 NOTICE / 版权声明（具体做法在 WP-01 打包验证时确认）。
5. **版本漂移**：2026-11-25 核对的版本会随时间变化；冻结前必须重新核对，并对每个引入依赖记录：名称、版本、许可证、用途、维护状态、引入理由（任务书治理规则第 8 条）。
6. **供应链**：本轮未安装依赖、未生成 lockfile；正式引入后只保留 `pnpm-lock.yaml` 一个 lockfile，并审查传递依赖许可证（建议后续引入许可审计工具，但本轮不擅自引入）。

---

## 4. 待验证项

- [ ] Tauri 双许可的准确表述（MIT/Apache-2.0）需从 tauri-apps/tauri LICENSE 原文确认。
- [ ] 完整传递依赖树许可证审计：需在 WP-01 安装依赖并生成 lockfile 后执行，本轮无 lockfile，无法审计。
- [ ] Electron 45 内嵌 Chromium 的许可/NOTICE 清单：WP-01 打包时确认。
- [ ] better-sqlite3 在 Electron ABI 下 rebuild 是否引入额外构建依赖许可：WP-03 确认。

---

> 本清单是调研产物，不构成法律意见；商业发行前须由负责人/法务复核。
