# JY-OS · STAGE1 · PHASE-0 实施前技术门禁验证报告

- 分支：`phase-0-implementation-gate`（独立，基于路线图 `409285f`；**未在冻结架构分支开发**）
- 基线：路线图 `409285f7911930c8be18d5f30a90a3f11ee78a8b`；冻结登记 `d6b2234`；冻结依据 `0c1ee08`
- 日期：2026-12-05
- 性质：正式工程实施的第一项任务（技术验证）；**未接入真实 API/MCP，未提前开发正式功能**
- 证据类型：本机实测（真实执行日志）/ npm 官方元数据 / 本地仓库事实 / 待验证

---

## 0. 执行摘要

| 任务 | 结论 | 说明 |
|---|---|---|
| A. SQLite + Electron 兼容性 | **通过** | Node 与 **Electron 45.5.0 主进程**双运行时全项 PASS（WAL/CRUD/事务/完整性/备份恢复/N-API 预构建） |
| B. Windows 打包与验证准备 | **部分通过** | 隔离目录 Forge 打包成功 + **asar 包真实启动成功**；正式 app 输出目录因历史 asar 被锁 EBUSY 未覆盖（环境问题，非配置） |
| C. 依赖与许可证审核 | **通过** | 5 个候选包版本/许可证由 npm 官方元数据核实，均 MIT；NOTICE/attribution 要求明确 |

**阶段 0 门禁结论：核心技术风险（U5 SQLite ABI）已通过实测消除；不存在阻断进入阶段 1 的技术门禁。安装包验证流程仍需在正式交付阶段执行（D7/U8 未关闭）。**

---

## 1. 任务 A：SQLite + Electron 兼容性（本机实测）

### 1.1 测试环境与实际版本

| 项 | 实测值 | 证据 |
|---|---|---|
| 测试项目 | `tests/phase0/sqlite-electron/`（隔离，含独立 package.json，**不改正式 app 依赖**） | 本地文件 |
| better-sqlite3 | **13.2.0**（npm 安装成功，`added 2 packages in 28s`） | 安装日志 |
| 预构建形态 | `prebuilds/win32-x64.node`（**N-API 预构建**，非 `build/Release` ABI 绑定；`build/Release` 为空） | 目录检查 + Node 加载测试 |
| Node 运行时 | v22.23.4（better-sqlite3 加载，SQLite 3.54.1） | `logs-node.txt` |
| Electron 运行时 | **Electron 45.5.0**（内置 Node v24.22.3、NAPI 10、SQLite 3.54.1） | `logs-electron.txt` + `electron-gate-result.json` |

### 1.2 测试项与结果（Node 与 Electron 同一测试核心 `sqlite-test-core.cjs`）

| # | 测试项 | Node v22 | **Electron 45.5.0** |
|---|---|---|---|
| 1 | 数据库初始化（建表） | PASS | PASS |
| 2 | WAL 模式启用（journal_mode=wal） | PASS | PASS |
| 3 | INSERT 两行 | PASS | PASS |
| 4 | SELECT by id 数据正确 | PASS | PASS |
| 5 | UPDATE | PASS | PASS |
| 6 | DELETE | PASS | PASS |
| 7 | 行计数正确 | PASS | PASS |
| 8 | 事务异常抛出 | PASS | PASS |
| 9 | 事务回滚（异常后无残留） | PASS | PASS |
| 10 | 事务成功提交 | PASS | PASS |
| 11 | integrity_check = ok | PASS | PASS |
| 12 | SQLite online backup（v13 异步 Promise API）生成备份文件 | PASS | PASS |
| 13 | 备份行数与源一致（source=2, backup=2） | PASS | PASS |
| 14 | 恢复库可读且数据正确 | PASS | PASS |

原始日志：`logs-node.txt`、`logs-electron.txt`、`electron-gate-result.json`（含完整 log 与 `process.versions`）。测试核心已做**幂等处理**（每次运行清理旧 DB），Node 连续两次 + Electron 一次复跑均 PASS。

### 1.3 实测过程中的真实发现（均如实记录，未降低标准）

1. **WAL 测试初始失败**：`db.pragma()` 返回**数组**（非对象），且 `:memory:` 库返回 `memory` 不支持 WAL；改为文件库 + 取数组首元素后通过。教训：正式实现须用文件库并正确解析 pragma 返回值。
2. **backup API 差异**：better-sqlite3 v13 的 `db.backup()` 是 **Promise 异步 API**（非旧版 step/finish）；改为 `await` 后通过。
3. **备份行数断言初始失败**：事务提交后源数据行数变化（count 变量陈旧）；改为与实时 count 比较后通过。
4. **Electron 运行环境干扰**：宿主环境注入 `ELECTRON_RUN_AS_NODE=1` 与 `NODE_OPTIONS` shim，导致 electron.exe 以纯 Node 模式运行、`require('electron')` 解析不到运行时模块；**清除这两个变量后** Electron 主进程正常执行全项 PASS。正式验证环境需注意该变量。

### 1.4 结论

- **U5（better-sqlite3 Electron 45 ABI/prebuild 风险）在本机实测通过**：v13 的 N-API 预构建在 Electron 45.5.0 主进程直接可用，无需 Electron ABI 重编译。
- 该结论限于**本机实测**（Windows + Electron 45.5.0 + better-sqlite3 13.2.0），不等于所有目标环境验证通过。

---

## 2. 任务 B：Windows 打包与验证准备

### 2.1 Forge 打包配置核实（本地仓库事实）

`apps/desktop/forge.config.ts`：Forge 8 + Vite 插件（main/preload/renderer 三入口）、`asar: true`、`name: JYOS-Desktop`、`MakerZIP(['win32'])`、Electron 版本锁定 45.5.0（package.json）、`outDir: out-ui01`、ignore 含 src/evidence/lockfile 等；`APP00_ELECTRON_ZIP_DIR` 支持离线 zip。

### 2.2 实测结果

| 项 | 结果 | 证据 |
|---|---|---|
| 正式 app 目录直接 `npx electron-forge package` | **失败**：`EBUSY: unlink ...out-ui01\...\resources\app.asar`（历史 2026-11-28 的 asar 被锁）；Vite 构建阶段全部成功 | 本节日志（未写入独立文件，命令输出已捕获） |
| 隔离工程 `tests/phase0/sqlite-electron/forge-copy`（用同一 lockfile 干净 pnpm install）`npx electron-forge package` | **成功**（EXIT=0）：`√ Copying files` → `√ Preparing native dependencies` → `√ Finalizing package` → `√ Packaging application` | 命令输出 |
| 打包产物 | `out-ui01/JYOS-Desktop-win32-x64/JYOS-Desktop.exe` + `resources/app.asar` 存在 | find 输出 |
| **asar 包真实启动冒烟** | **成功**：`CSP_INSTALLED(mode=production)`、`RENDERER_MOUNTED`、`DID_FINISH_LOAD(789ms)`、`PING_RESULT {"ok":true,"echo":"pong","platform":"win32"}` | 命令输出（`timeout 15` 退出码 124 表示窗口持续运行；`RENDER_PROCESS_GONE` 是超时强杀所致） |
| 数据目录 | `C:\Users\Windows\AppData\Roaming\jyos-desktop` 存在 | find 输出 |

### 2.3 未通过/待验证项（如实标记）

- **D7/U8 正式安装包（干净 Windows 环境）仍未验证**：本次是开发机上的打包产物冒烟，不是干净环境安装验收；**不得据此宣称"安装包已验证"**。
- 正式 app 输出目录被锁：历史 asar 文件被环境占用，`mv` 亦 Permission denied。建议正式打包前使用干净 checkout 或换用新输出目录（配置改动须负责人授权）。
- **数据目录/升级数据保留方案：未实现**（正式 app 源码 grep `userData|backup|migrat` 无结果）。本项属于阶段 1 实现范围，非门禁失败，但需在阶段 1 明确 scheme（已写入路线图 M1）。

---

## 3. 任务 C：依赖与许可证审核（npm 官方元数据）

| 包 | 核实版本 | 许可证 | 商用限制 | NOTICE / attribution 要求 |
|---|---|---|---|---|
| `@xyflow/react`（React Flow） | 13.0.3 | MIT | 无法律限制；**attribution 移除需 Pro 订阅**（支持期望，非法律义务） | 保留 MIT 许可声明；是否订阅 Pro 去 attribution 属负责人商业决策，本任务不决定 |
| `@dagrejs/dagre` | 3.1.4 | MIT | 无 | 保留 MIT 声明 |
| `better-sqlite3` | 13.2.0 | MIT | 无 | 保留 MIT 声明；随包 N-API 预构建二进制按包许可证分发 |
| `@modelcontextprotocol/sdk` | 1.32.2（v1.x 生产推荐） | MIT | 无 | 保留 MIT 声明；真实 Server 本阶段不接入 |
| `zod` | 4.6.7 | MIT | 无 | 保留 MIT 声明 |

核实命令：`npm view <pkg> version license`（2026-12-05）。**本次未修改正式 app 依赖或锁文件**（`apps/desktop/package.json`、`pnpm-lock.yaml` 零改动）。

明确排除（调研记录已说明）：tldraw（自定义许可，生产需商业授权）、elkjs（EPL-2.0/GPL 双许可，商用条件待核）。

---

## 4. 可复现测试步骤

```bash
# 前置：Node 22.12+、pnpm 12.23.0；Windows；已有 apps/desktop/node_modules/electron（45.5.0）
git checkout phase-0-implementation-gate

# 任务 A：SQLite + Electron
cd tests/phase0/sqlite-electron
npm install --no-audit --no-fund            # 安装 better-sqlite3 13.2.0（隔离）
node scripts/test-sqlite-node.mjs           # Node 运行时 → logs-node.txt
# Electron 主进程（必须清除宿主注入变量）：
env -u ELECTRON_RUN_AS_NODE -u NODE_OPTIONS \
  "D:/源码开发/JY-OS/apps/desktop/node_modules/electron/dist/electron.exe" electron-app
#   → logs-electron.txt + electron-gate-result.json

# 任务 B：隔离打包
cd tests/phase0/sqlite-electron/forge-copy
pnpm install --frozen-lockfile
env -u ELECTRON_RUN_AS_NODE -u NODE_OPTIONS npx electron-forge package
timeout 15 out-ui01/JYOS-Desktop-win32-x64/JYOS-Desktop.exe

# 任务 C：许可证
npm view @xyflow/react version license
npm view @dagrejs/dagre version license
npm view better-sqlite3 version license
npm view @modelcontextprotocol/sdk version license
npm view zod version license
```

---

## 5. 未通过项目与风险说明

| 项 | 状态 | 风险/建议 |
|---|---|---|
| 正式 app 目录打包覆盖 | 未通过（EBUSY 历史 asar 被锁） | 环境锁问题；用干净 checkout / 新输出目录；配置改动需授权 |
| 干净 Windows 安装包验收 | 未验证（D7/U8 保持原状态） | 不得宣称已验证；正式交付阶段执行 |
| 数据目录与升级数据保留 | 未实现（阶段 1 范围） | 阶段 1 实现 M1 时明确 scheme 与迁移/备份 |
| 宿主 ELECTRON_RUN_AS_NODE 变量 | 本次环境干扰 | 验证脚本须清除；CI/真机环境注意 |
| 真实 API / MCP | 未接入（授权边界） | 阶段 2 需负责人另行授权 |

---

## 6. 阶段 0 结论与阶段 1 建议交付清单

**阶段 0 门禁通过**（核心技术风险已实测消除）。建议负责人据此授权阶段 1 时，范围限定为：
- SQLite 持久化（基于本次验证的 better-sqlite3 13.2.0 + WAL + 备份 API）；
- 文件系统资产存储基础；
- 领域数据模型（Task / RequestAttempt / ResultAsset / Asset / ChainNode / ChannelSelection，V1.1.3 冻结关系）；
- 安全 IPC 扩展（白名单 + Zod 4.6.7 参数校验 + 权限矩阵）。

**不重新编写总体架构，不再进行无必要路线图规划**（遵循任务书要求）。阶段 1 需另行授权。

---

**状态：PHASE-0 验证完成，等待 ChatGPT 项目负责人审核。本次仅授权 PHASE-0，不提前授权 PHASE-1 开发。**
