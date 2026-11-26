# JY-OS WP-00 版本兼容矩阵

- 文档版本：v0.1
- 日期：2026-11-25
- 核对人：技术执行工程师
- 来源日期：所有版本与官方声明核对于 **2026-11-25**
- 证据标注规则：**[官方]** 官方文档/发布记录确认 · **[npm]** npm registry 元数据确认 · **[本机]** 本机实测 · **[推断]** 基于证据推断 · **[待验证]** 尚需 WP-01 等实测

> 重要：本文件是**调研核对结果**，不是本机运行验证。除明确标注 **[本机]** 的项外，均未在本机安装或运行这些依赖。本机当前没有 electron / tsc / vite / forge（全局均未安装），Node 为 v22.22.2 便携版。

---

## 1. 核心工具链精确版本（候选基线）

| 组件 | 精确版本 | 许可证 | Node 引擎要求 | 证据 |
|---|---|---|---|---|
| Electron | 45.5.0 | MIT | `>= 22.12.0`（npm 元数据） | [npm] + [官方] Electron 45 于 2026-10-21 发布，含 Chromium 156 / Node 24.22.0 |
| Electron Forge CLI | 8.0.1 | MIT | `>= 22.13.0`（npm 元数据） | [npm]；[官方] v8.0.1 release notes 声明 **Node.js 22.17+**、ESM-only —— 见第 5 节冲突标注 |
| @electron-forge/plugin-vite | 8.0.1 | MIT | `>= 22.13.0` | [npm] + [官方] Forge 8 release：Vite 插件 stable，target Vite 8 |
| Vite | 8.3.8 | MIT | `^20.19.0 \|\| >=22.12.0` | [npm] dist-tags: latest=8.3.8, previous=6.4.6, beta=8.4.0-beta.2 |
| @vitejs/plugin-react | 6.3.0 | MIT | `^20.19.0 \|\| >=22.12.0` | [npm] |
| React | 19.3.1 | MIT | `>=0.10` | [npm] dist-tags: latest=19.3.1；canary/next 为 19.3.0 系列，**不采用** |
| react-dom | 19.3.1 | MIT | — | [npm] |
| TypeScript | 7.0.2 | Apache-2.0 | `>=16.20.0` | [npm] dist-tags: latest=7.0.2, beta=7.1.0-beta, rc=7.0.1-rc；[官方] 2026-07-08 发布 |
| TypeScript（回退候选） | 6.0.3 | Apache-2.0 | `>=14.17` | [npm]；[官方] TS 6 是最后一版 JS 代码库编译器 |
| Node.js（构建基线） | 24.22.3（LTS "Krypton"） | — | — | [官方] nodejs.org previous-releases：v24 状态 LTS，最后更新 2026-11-10 |
| pnpm | 12.23.0 | MIT | `>=18`（npm 安装时） | [npm] latest=12.23.0；[官方] pnpm 12 支持 Node 24 |
| Vitest | 5.1.2 | MIT | `^22.12.0 \|\| ^24.0.0 \|\| >=26.0.0` | [npm] |
| Oxlint | 1.95.0 | MIT | `^20.19.0 \|\| >=22.12.0` | [npm]；[官方] 基于 Oxc（Rust），type-aware lint 后端用 TS7 的 Go 实现或 TS7.1 Rust 移植 |
| ESLint | 10.15.0 | MIT | `^20.19.0 \|\| ^22.13.0 \|\| >=24` | [npm]；与 typescript-eslint 组合时受 TS7 API 限制（见 TS 矩阵） |
| @xyflow/react | 13.0.3 | MIT | `>=20` | [npm]；[官方] MIT 许可，移除 attribution 需订阅 Pro（非法律要求） |
| pixi.js | 8.23.0 | MIT | — | [npm]；[官方] WebGL renderer 推荐生产，WebGPU 实验性 |
| better-sqlite3 | 13.2.0 | MIT | `>=22` | [npm]；[官方] 主流平台有预编译二进制，需匹配 Node ABI |
| @playwright/test | 1.65.1 | Apache-2.0 | `>=20` | [npm] |
| @modelcontextprotocol/sdk | 1.32.2 | MIT | `>=18` | [npm] |

---

## 2. 最小兼容矩阵（Electron 容器主链路）

| 组合 | 版本 | 兼容结论 | 证据强度 | 备注 |
|---|---|---|---|---|
| Node 24.22.3 + Forge 8.0.1 | 满足 | ✅ 兼容 | [官方] + [npm] | Forge 8 release 要求 Node 22.17+，Node 24 满足；[本机] 当前 Node 22.22.2 也满足 npm 元数据下限，可作初步探测 |
| Forge 8.0.1 + plugin-vite 8.0.1 | 8.0.1 / 8.0.1 | ✅ 配套 | [npm] | 同版本发布，配套使用 |
| plugin-vite 8.0.1 + Vite 8.3.8 | 目标 Vite 8 | ✅ 官方声明兼容 | [官方] release notes："The Vite plugin targets Vite 8. Upgrade vite to 8.x" | **本机构建未验证** → WP-01 |
| Vite 8.3.8 + @vitejs/plugin-react 6.3.0 | 8 / 6 | ✅ 引擎兼容 | [npm] | 两者 engines 相同；**本机构建未验证** → WP-01 |
| React 19.3.1 + TypeScript 7.0.2 | 19.3 / 7.0 | ✅ 语言层兼容（JSX 类型检查待实测） | [官方] TS7 与 TS6 类型检查兼容；[待验证] JSX/React 类型检查本机实测 → WP-01 | TS7 不含 API 的限制见第 3 节 |
| Electron 45.5.0 + better-sqlite3 13.2.0 | 45 / 13 | ⚠️ 需 rebuild 验证 | [官方] Forge 用 @electron/rebuild 针对 Electron 内置 Node 重建原生模块；[待验证] 预编译二进制是否匹配 Electron 45 ABI → WP-03 | 本机 MSVC/SDK 未确认 |
| Electron 45.5.0 + safeStorage 异步 API | 45 | ✅ 可用 | [官方] 同步 API 弃用、Electron 46 移除；异步 API 在 45 可用 | 新代码必须用异步 API |

### 2.1 Forge 8 主进程/preload 产物路径变更（Breaking change）

[官方] Forge 8 release notes：

- "Main and preload bundles are emitted as `.cjs`."
- Vite 迁移：`"main": ".vite/build/main.cjs"`，preload 用 `path.join(__dirname, 'preload.cjs')`。

注意：Forge 在线 Vite 插件配置页仍给出旧路径 `.vite/build/main`（未同步更新），**以 release notes 为准**。此项进入 WP-01 检查清单。

---

## 3. TypeScript 7 工具链兼容矩阵（关键风险区）

| 工具 | 版本 | 与 TS 7.0.2 兼容 | 证据 | 结论 |
|---|---|---|---|---|
| React + JSX 类型检查（`tsc`） | 19.3.1 | ✅ 预期兼容 | [官方] TS7 与 TS6 类型检查/CLI 行为兼容；[待验证] 本机实测 → WP-01 | 可用 TS7 |
| Vite 8 + Forge 8 构建 | 8.3.8 / 8.0.1 | ✅ 转译不由 tsc 完成（Vite 用 esbuild/rolldown） | [推断] + [待验证] → WP-01 | 构建链路不依赖 TS Compiler API |
| Oxlint（lint） | 1.95.0 | ✅ 官方明确支持 | [官方] Oxlint type-aware lint 后端 `tsgolint` 使用 TS7 Go 实现，`tsrs` 用 TS7.1 Rust 移植 | **推荐**：规避 typescript-eslint 的 TS6 依赖 |
| ESLint + typescript-eslint | 10.15.0 | ❌ 受阻 | [官方] "TypeScript 7 does not ship with an API ... typescript-eslint ... rely on TypeScript 6.0" | 若选 ESLint 系，需 TS6（同负责人 Q3 禁令冲突） |
| Vitest（测试） | 5.1.2 | ✅ 预期兼容 | [推断] Vitest 用 Vite 转译 TS，不直接依赖 TS Compiler API；[待验证] → WP-01 | 需用 Mock 验证 |
| VS Code | — | ✅ 有专门扩展 | [官方] "VS Code has a dedicated extension for TypeScript 7 ... will ship as part of VS Code itself" | 需确认团队 VS Code 是否启用 TS7 LS |
| AI 编程 Agent / IDE 诊断跳转 | — | ⚠️ 待验证 | [官方] TS7 通过新 LSP 支持 IDE；[待验证] 具体 AI 工具对 TS7 语言服务器的支持 → WP-01 | 负责人 Q3 明确要求验证 |
| Volar / Vue / MDX / Astro / Svelte | — | ❌ 受阻 | [官方] "can only currently rely on TypeScript 6.0" | 本项目 React-only，不采用这些技术，不构成阻塞 |

### 3.1 TS7 的硬限制（原文要点，[官方]）

- "it does not ship with an API. We expect TypeScript 7.1 to ship with a new (and different) API"
- "TypeScript 7 does not yet expose a stable programmatic API, and so tools (such as Volar) which embed TypeScript into their own compilers and language services can only currently rely on TypeScript 6.0."
- 官方并存方案：`@typescript/typescript6` 提供 `tsc6`，npm alias `typescript@npm:@typescript/typescript6`。

**与负责人 Q3 的冲突**：Q3 禁止"为了追求新版本而引入双 TypeScript 版本的长期复杂配置"。而官方对 TS7 的限制给出的正是双版本方案。
**本执行工程师不裁决**：若 lint 选用 Oxlint（不依赖 TS Compiler API），则可能无需双版本即可采用 TS7——此为 WP-00 建议，交由负责人裁决（见 `wp00-decision-proposals.md` Q-A）。

---

## 4. Node 与 pnpm 锁定方案

### 4.1 Node 24 LTS [官方]

- 版本：v24.22.3，代号 Krypton，状态 LTS，最后更新 2026-11-10。
- 电子运行时：Electron 45 内嵌 Node v24.22.0——构建基线 24.22.3 与运行时 24.22.0 存在**补丁版本差异**（同主版本），可接受；以 Electron 实际内嵌为准。
- 不采用 v27（Alpha）、不采用 v26（虽为 LTS 但负责人指定 24）。
- 当前本机 Node v22.22.2 [本机] 仅可用于 WP-00 初步探测，不作为项目基线。

### 4.2 pnpm 12.23.0 [官方] [npm]

- pnpm 官方兼容表：pnpm 12 支持 Node 24；pnpm 12 从 npm 安装时需要 Node（>=18），standalone 脚本安装可不依赖 Node。
- 负责人 Q6 要求用 Corepack / `packageManager` 字段锁定。
- 建议写法（待负责人批准后写入根目录配置）：
  ```json
  { "packageManager": "pnpm@12.23.0" }
  ```
- 注意：pnpm 官方安装页当前推荐 `npx get-pnpm`，与 Corepack 方式并存；本轮**未安装** pnpm，也未写 `packageManager` 字段（按 Q9：版本锁定文件需先由 WP-00 报告建议）。
- 仓库只保留一个正式 lockfile：`pnpm-lock.yaml`。`.gitignore` 已确保不忽略它、并忽略 node_modules。

---

## 5. 证据冲突与差异登记（不掩盖）

| 编号 | 冲突/差异 | A 来源 | B 来源 | 处理 |
|---|---|---|---|---|
| C1 | Forge Vite 插件是否 stable / 目标 Vite 8 | Forge 在线配置页仍写："As of Electron Forge v7.5.0, Vite support ... marked as **experimental**" | Forge **v8.0.1 release notes**："The Vite plugin is promoted to **stable** ... It now targets **Vite 8**" | 以 release notes 为准（更权威且更新）；在线配置页为滞后文档。负责人 Q4 判断正确 |
| C2 | Forge 最低 Node 版本 | npm 元数据 `>=22.13.0` | release notes 声明 Node.js 22.17+、ESM-only | 采用更严格的 **22.17+**；Node 24 满足，不受影响 |
| C3 | 主进程产物路径 | 在线 Vite 插件页：`.vite/build/main` | release notes：`.vite/build/main.cjs` | 以 release notes 为准，进入 WP-01 实测清单 |
| C4 | TypeScript 7 与 typescript-eslint | 负责人 Q3 要求验证 lint | 官方：TS7 无 API，typescript-eslint 需 TS6 | 不裁决；建议 Oxlint 路线，提交负责人 |

---

## 6. 待验证清单（本机实测，属于后续 WP，本轮未做）

- [ ] WP-01：Node 24.22.3 + pnpm 12.23.0 环境下 `create-electron-app --template=vite-typescript` 能否启动、`npm run make` 能否产出 Windows 安装包。
- [ ] WP-01：Vite 8.3.8 + Forge plugin-vite 8.0.1 最小 dev / prod 构建是否通过；`.cjs` 产物路径是否正确。
- [ ] WP-01：TS 7.0.2 对 React 19 JSX 的 `tsc --noEmit` 是否通过。
- [ ] WP-01：Oxlint / Vitest / AI 编程工具在 TS7 下的诊断与跳转体验。
- [ ] WP-03：better-sqlite3 13.2.0 是否有匹配 Electron 45 ABI 的预编译二进制；`@electron/rebuild` 是否触发 MSVC 需求。
- [ ] WP-03：MSVC / Windows SDK 是否实际安装（当前仅确认标准路径未发现，未被授权安装）。
- [ ] WP-01/02：Electron 冷启动、空闲内存、安装包体积基线（以 Q8 参考机测量）。

---

## 7. 官方来源清单（访问日期均为 2026-11-25）

1. Electron 45 发布公告：https://www.electronjs.org/blog/electron-45-0
2. Electron 版本支持策略：https://www.electronjs.org/docs/latest/tutorial/electron-timelines
3. Electron safeStorage API：https://www.electronjs.org/docs/latest/api/safe-storage
4. Electron utilityProcess API：https://www.electronjs.org/docs/latest/api/utility-process
5. Electron Forge v8.0.1 release notes：https://github.com/electron/forge/releases/tag/v8.0.1
6. Electron Forge Vite 插件文档（滞后页）：https://www.electronforge.io/config/plugins/vite
7. Electron Forge 入门文档：https://www.electronforge.io/
8. Node.js 发布状态：https://nodejs.org/en/about/previous-releases
9. pnpm 安装与兼容性：https://pnpm.io/installation
10. TypeScript 7.0 公告：https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/
11. TypeScript 博客索引：https://devblogs.microsoft.com/typescript/
12. Oxlint 文档：https://oxc.rs/docs/guide/usage/linter.html
13. React Flow / xyflow 仓库（MIT）：https://github.com/xyflow/xyflow
14. PixiJS 渲染文档：https://pixijs.download/v8.14.3/docs/rendering.html
15. SQLite WAL 文档：https://www.sqlite.org/wal.html
16. better-sqlite3 README：https://github.com/WiseLibs/better-sqlite3/blob/master/README.md
17. Tauri 2 简介：https://v2.tauri.app/start/
18. Tauri 2 Windows 前置条件：https://v2.tauri.app/start/prerequisites/
19. Node worker_threads 文档：https://nodejs.org/api/worker_threads.html
20. MCP 安全最佳实践：https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices
21. npm registry dist-tags / metadata（各包）：`npm view <pkg> version dist-tags engines license --json`
