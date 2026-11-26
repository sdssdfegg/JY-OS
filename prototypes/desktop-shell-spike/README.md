# WP-01 Desktop Shell Spike（技术验证原型，非产品代码）

## 目的

验证 Electron 45 + Forge 8 + Vite 8 + React 19 + TypeScript 7 + Oxlint 工具链在参考机 R1（Windows）上的最小可用性，覆盖：

- Electron 主进程 / 渲染进程 / Preload 隔离
- 类型化 IPC（contextBridge + ipcRenderer.invoke，白名单通道，zod 参数校验）
- 受限文件读取（用户选择、只读、≤256KB）
- utilityProcess 后台任务隔离、进度、取消与资源释放
- 开发启动 / 生产构建 / Windows zip 打包
- 启动耗时、空闲内存、产物大小采集

## 目录

```text
src/
  main/index.ts       主进程：窗口、IPC、utilityProcess 管理
  main/task-worker.ts utility process worker（模拟长任务）
  preload/index.ts    contextBridge 类型化 API（sandbox）
  renderer/           React 最小验证 UI
  contracts.ts        共享 IPC 契约
vite.*.config.ts      主/预加载/渲染/worker 构建配置
forge.config.ts       Forge 8 配置（Vite 插件、zip maker）
```

## 命令（在 prototypes/desktop-shell-spike 目录）

```bash
corepack pnpm install --config.node-linker=hoisted
corepack pnpm exec tsc --noEmit -p tsconfig.json     # 类型检查
corepack pnpm exec oxlint src                         # lint
corepack pnpm start                                   # 开发启动
corepack pnpm make                                    # 生产构建 + Windows zip 打包
node scripts/measure.mjs sizes out                    # 产物大小
```

## 安全约束（验证用）

- `contextIsolation: true` / `sandbox: true` / `nodeIntegration: false` / `webSecurity: true`
- IPC 白名单：仅 4 个 spike 通道；RUN_MOCK_TASK 参数用 zod 校验
- 文件读取：只读取用户明确选择的文件，禁止写入，大小上限 256KB
- 外部链接仅允许 https，用系统浏览器打开

## 状态

Stage 0 / WP-01 技术验证原型，**不是产品代码**，不得直接转为正式产品。
