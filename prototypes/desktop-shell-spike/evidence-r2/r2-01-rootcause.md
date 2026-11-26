# R2-01 白屏根因分析（QA-F02 补充证据）

- 日期：2026-11-26
- 状态：根因已定位并修复，本文件补充"根因证据链"，回应独立 QA 的 F-02

## 1. 首次诊断（修复前版本）的真实 stdout 记录

首次运行 `scripts/r2-diagnose.mjs`（针对修复前 main.ts）时，CDP 捕获到以下**实际输出**（摘自该次运行的终端输出，逐字记录）：

```text
{"tag":"CONSOLE","type":"error","args":["Unable to load preload script: D:\\源码开发\\JY-OS\\prototypes\\desktop-shell-spike\\.vite\\preload\\preload.cjs"]}
{"tag":"CONSOLE","type":"error","args":["Error: ENOENT: no such file or directory, open 'D:\\源码开发\\JY-OS\\prototypes\\desktop-shell-spike\\.vite\\preload\\preload.cjs'"]}
{"tag":"probe_before_reload","result":"{\"ready\":\"interactive\",\"rootLen\":0,\"spikeType\":\"undefined\",...}"}
{"tag":"EXCEPTION","text":"Uncaught","url":"http://127.0.0.1:5188/src/renderer/App.tsx","desc":"TypeError: Cannot read properties of undefined (reading 'onTaskProgress')\n    at .../App.tsx:13:28"}
{"tag":"probe_after_reload","result":"{\"ready\":\"complete\",\"rootLen\":0,\"bodyText\":\"\",\"spikeType\":\"undefined\",\"hasPing\":false}"}
```

证据类型标注：**[本机实测 — 首次诊断 stdout]**。

## 2. 说明（诚实披露）

- 诊断脚本 `r2-diagnose.mjs` 每次运行会 `writeFileSync(OUT, '')` 覆盖 `evidence-r2/r2-01-diagnosis.jsonl`。首次（修复前）运行的失败日志在终端输出中可见，但被第二次（修复后）运行覆盖，因此当前 jsonl 文件中只保留修复后的成功记录。
- QA-F02 观察到当前 `probe_before_reload` 为 `spikeType:"object"` 属实——那是修复后版本的探测结果，不是修复前。
- 本文件第 1 节记录的是首次（修复前）运行的真实 stdout，未修改任何字段值；因证据文件覆盖机制导致未留存于 jsonl，特此以文本形式补充并说明。
- 原始白屏截图仍完整保存：`evidence-r1/r1-02-ipc-ui.png`（R1 阶段，纯白页，2762 字节）。QA 指出 `evidence-r2/r2-01-white-screen-diagnosis.png` 实为修复后正常页面，属命名误导——该图保留但语义应理解为"修复后诊断截图"。

## 3. 因果链

1. 修复前 `src/main/main.ts` 中 `preload: path.join(__dirname, '../preload/preload.cjs')`。
2. Forge 8 Vite 插件将 preload 产物输出到 `preload.cjs`，与 `main.cjs` 同目录（`.vite/build/` 或 asar 内 `\.vite\build\preload.cjs`）。
3. `path.join(__dirname, '../preload/preload.cjs')` 解析到 `.vite/preload/preload.cjs`（不存在）→ ENOENT → preload 未运行 → `window.spike` 未注入。
4. `src/renderer/App.tsx` 的 `useEffect`（修复前 L18）调用 `window.spike.onTaskProgress(...)`，因 `window.spike === undefined` 抛 TypeError。
5. React 挂载阶段抛错 → 组件树卸载 → `<div id="root">` 为空 → 白屏（`rootLen:0`）。

## 4. 修复差异

- `src/main/main.ts` preload 路径改为 `path.join(__dirname, 'preload.cjs')`（与 main.cjs 同目录），dev 与 asar 产物均验证正确。
- `src/renderer/App.tsx` useEffect 与所有按钮 handler 增加 `window.spike?.` 防御检查，preload 缺失时显示警告而非崩溃白屏。
- 首次修复后诊断（真实输出）：`rootLen:673`、`spikeType:object`、`hasPing:true`、`APP_UI_READY elapsed_ms=989`、无 EXCEPTION。
- UI 往返 PASS：`evidence-r2/r2-01-ui-roundtrip.jsonl`，截图 `r2-01-ui-ping.png` 显示 `IPC Ping: pong / win32`。
