# R1-07 Electron / IPC 安全静态复核（独立 QA）

- 日期：2026-11-26
- 复核对象：`prototypes/desktop-shell-spike/src/**`
- 方法：逐文件源码审查，引用具体路径与行号；未运行（静态）。
- 结论：**PARTIAL** — 核心隔离配置到位，但发现 2 项缺口（CSP 未设置、IPC 发送方未校验），如实报告，不写"通过"。

## 1. 逐项核对表

| 检查项 | 结论 | 证据（文件:行号） |
|---|---|---|
| `nodeIntegration: false` | ✅ PASS | `src/main/main.ts:65` |
| `contextIsolation: true` | ✅ PASS | `src/main/main.ts:63` |
| `sandbox: true` | ✅ PASS | `src/main/main.ts:64` |
| `webSecurity: true` | ✅ PASS | `src/main/main.ts:66` |
| 严格 CSP | ❌ **FAIL（缺口）** | 全项目无 `Content-Security-Policy` 设置；`src/main/main.ts` 未调用 `session.webRequest.onHeadersReceived` 注入 CSP；`src/renderer/index.html`（项目根 `index.html`）无 `<meta http-equiv="Content-Security-Policy">`。 |
| Preload 仅暴露最小、逐条定义 API | ✅ PASS | `src/preload/preload.ts:8-18`：仅 ping/openTextFile/runMockTask/cancelMockTask/onTaskProgress 五个方法；L20 `contextBridge.exposeInMainWorld('spike', api)` |
| 不暴露任意 `ipcRenderer` | ✅ PASS | `src/preload/preload.ts`：未暴露 ipcRenderer 对象本身，只封装 invoke/on |
| 不暴露 Node API 给 renderer | ✅ PASS | `src/preload/preload.ts` 无 require/process/fs；`sandbox:true` + `contextIsolation:true` 双重保障 |
| IPC 通道 allowlist | ✅ PASS | `src/contracts.ts:7-12`：4 个 spike 通道常量；preload 仅用这些常量（L9-12） |
| IPC 参数 schema 校验 | ✅ PARTIAL | `src/main/main.ts:53-55` 定义 zod schema；L160 `RUN_MOCK_TASK` 用 `safeParse` 校验；但 `PING`/`OPEN_TEXT_FILE`/`CANCEL_MOCK_TASK` 无参数（无 schema 需求），`OPEN_TEXT_FILE` 未校验 event 来源 |
| IPC 发送方校验 | ❌ **FAIL（缺口）** | `src/main/main.ts:131,135,159,203`：4 个 `ipcMain.handle` 的 event 参数均为 `_event`，未校验 `event.senderFrame.url` / senderFrame 来源 |
| 无任意文件系统能力暴露 | ✅ PASS | `src/contracts.ts:24-30` SpikeApi 无任意路径读写接口；`src/main/main.ts:135-157` OPEN_TEXT_FILE 仅用户对话框选择 + 只读 + 256KB 上限 + 4096 字符截断 |
| 无写文件/删除接口 | ✅ PASS | `src/main/main.ts` 的 IPC handler 只有 `fs.stat`/`fs.readFile`（L148,L152）；证据写入仅在 selftest 主进程侧（`writeEvidence` L44-51），非 renderer 可触发 |
| 不记录密钥/凭证/文件正文到普通日志 | ⚠️ PARTIAL | `src/main/main.ts:102-110` 仅转发 `[WP01]` 前缀的 renderer console；`selftest-evidence.jsonl` 含文件路径（R1-03 测试用绝对路径）与任务状态，**不含文件正文**（content 仅在 IPC 返回值中不落盘）；无凭证。文件正文未写日志 → 符合。标 PARTIAL 因 selftest 记录包含本地绝对路径，建议生产代码脱敏。 |
| 窗口打开处理 | ✅ PASS | `src/main/main.ts:92-98`：setWindowOpenHandler 仅允许 https 外链交系统浏览器，其余 deny |
| 外部链接 | ✅ PASS | `src/main/main.ts:95` `shell.openExternal(url)` 仅 https（L94 校验） |

## 2. 缺口详情与建议

### 缺口 A：严格 CSP 未设置（FAIL）
- 影响：renderer 若被注入脚本，可执行任意 JS（虽 sandbox/nodeIntegration 限制了 Node 访问，但 UI/DOM 层无 CSP 防护）。
- 建议（不在本轮实施，提交负责人）：在 `src/main/main.ts` app.whenReady 中注入：
  ```ts
  session.defaultSession.webRequest.onHeadersReceived((details, cb) => {
    cb({ responseHeaders: { ...details.responseHeaders,
      'Content-Security-Policy': ["default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'"] } });
  });
  ```
  并在 `index.html` 添加等价 meta。注意 dev 模式 Vite HMR 需放宽 `connect-src`/`script-src`，生产用严格策略。
- WP-01 性质：技术验证原型，非产品；该缺口**不阻断** Stage 1，但必须在 Stage 1 安全基线中修复。

### 缺口 B：IPC 发送方校验缺失（FAIL）
- 影响：当前应用只有一个 BrowserWindow，风险有限；但不符合"发送方校验"治理要求。
- 建议（Stage 1 实施）：每个 handle 首行加
  ```ts
  if (!event.senderFrame?.url.startsWith('file://') && !event.senderFrame?.url.startsWith('http://localhost')) return reject;
  ```
  或用 `webContents.id` 白名单。
- WP-01 性质：原型单窗口，风险可控；列为 Stage 1 必做。

## 3. 正面结论

核心进程隔离（sandbox + contextIsolation + nodeIntegration off）与"最小 API 暴露 + 通道 allowlist + zod 参数校验"均到位，符合架构文档安全基线的主要方向。两个缺口属"纵深防御"层，非架构性错误。

## 4. 独立 QA 声明

本复核由执行 Agent 以独立审查视角完成（非复述实现测试），基于静态源码逐行核对，未复用实现方的"安全检查通过"结论。所有 FAIL 项均给出文件与行号，未隐藏。
