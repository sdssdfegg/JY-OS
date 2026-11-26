> **历史快照**：本文针对 R3 交付 ZIP `c3d726ae…`（out-r3ship，含 frame-ancestors meta）。R3A 最终 ZIP 为 `6c39072d…`（out-r3a-final，meta 无 frame-ancestors、无测试 IPC），清洁审查见 `evidence-r3/r3a-f01-rootcause-and-verification.md` §4.1；另 R3A QA 发现旧包审查未覆盖 node_modules 内 Vitest 缓存，已在 forge.config ignore 修复并重建。

# R3-04 最终包内容清洁审查 — PASS（R3 历史快照）

- 日期：2026-11-26
- 最终 ZIP：`out-r3deliver/make/zip/win32/x64/JYOS-Desktop-Spike-win32-x64-0.0.1.zip`（QA 复审后清理 @vitest 空目录的最终交付包）
- ZIP SHA-256：`c3d726ae308a505cd94bc3af52d382e5b112b666d6130636e3280a9ea3f3b605`
- ZIP 大小：161,078,653 bytes
- 存储路径：`D:\源码开发\JY-OS\prototypes\desktop-shell-spike\out-r3deliver\make\zip\win32\x64\`（不入 Git、不上传）
- 历史候选（已被最终包取代）：out-r3final SHA `d711b208…716a`、out-r3csp `d2203279…1513e17`、out-r3ship `77331657…1513e17`。

## 1. 最终 ASAR 顶层清单（[本机实测]，npx asar list）

```text
\.vite
\.vite\build\main.cjs
\.vite\build\preload.cjs
\.vite\build\task-worker.cjs
\.vite\renderer\main_window\assets\index-CFM_hQ7j.js
\.vite\renderer\main_window\index.html
\package.json
\node_modules\...（仅生产依赖）
```

## 2. 禁止项验证（全部不存在）

| 禁止项 | 结果 |
|---|---|
| evidence-r* | 不存在 |
| out* | 不存在 |
| UICHECK.flag / CDP.flag / SELFTEST.flag | 不存在 |
| selftest JSONL / perf-raw.jsonl | 不存在 |
| 调试截图（*.png） | 不存在 |
| node_modules/.vite-temp | 不存在 |
| .vite-* 临时目录 | 不存在 |
| 开发脚本 scripts/、src/ | 不存在 |
| node_modules.broken-* | 不存在 |
| pnpm-lock.yaml / pnpm-workspace.yaml / vite config / tsconfig | 不存在 |
| 临时日志 *.log/*.csv | 不存在 |

`index.html`（项目根 dev 入口）也被排除；packaged 使用 `.vite/renderer/main_window/index.html`。

## 3. CDP hook 生产禁用双重检查

- **源码**：`src/main/main.ts` CDP hook 加 `!app.isPackaged` 条件；packaged 下即使有 CDP.flag 也仅打印 "remote debugging disabled in packaged build"，不 appendSwitch。
- **打包产物**：`npx asar extract` 后 `main.cjs` 含 `isPackaged&&e.existsSync(t)&&console.warn("[WP01] CDP.flag present but ignored: remote debugging disabled in packaged build")`，无无条件 appendSwitch 路径。

## 4. 生产 CSP（packaged renderer，file:// 加载）

- 实现：Vite 插件 `apply:'build'` 仅在生产构建向 renderer HTML 注入 meta CSP（HTTP header CSP 对 file:// 无效）。
- 打包产物 `.vite/renderer/main_window/index.html` 实测含：
  `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`
- `unsafe-eval` 计数 0；`5188`/dev origin 计数 0。
- dev 模式仍由 main.ts `onHeadersReceived` 注入带 HMR 例外的 CSP，未受影响。
- 运行时阻断验证：受 R3-01 packaged 启动 BLOCKED 限制，**未执行**（静态产物验证 PASS，运行时 NOT RUN）。

## 5. 说明

本审查基于最终 ASAR/ZIP 清单（非开发目录）。ZIP 内 Electron 二进制与 DLL 为应用运行必需，不属"安装包提交到 Git"范畴；仅记录大小/SHA，不纳入 Git 与交付包。
