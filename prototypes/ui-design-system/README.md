# UI-00 Design System Gallery（隔离原型）

- 性质：隔离式设计系统展示原型，**不是产品代码**；WP-01 已验收的 `prototypes/desktop-shell-spike/` 未改动。
- 职责：展示 JY-OS 设计 Token（浅/深主题）与基础组件的真实渲染和交互，供负责人验收设计语言与组件基础。
- 入口：`src/main.tsx` → `src/App.tsx`；Token 单一来源 `src/styles/tokens.css`。
- 公开内容（供后续模块参考/复制）：`src/components/ui/`（Button/Input/Textarea/Select/Checkbox/Switch/Tabs/Dialog/Menu/Tooltip/Toast/Progress/Skeleton/Empty/Error），`src/components/gallery/`（仅展示用 Section）。
- 依赖：独立 `package.json` + `pnpm-lock.yaml` + `pnpm-workspace.yaml`；基线 React 19.3.1 / Vite 8.3.8 / TS 7.0.2，新增 Tailwind 4.3.5 / Base UI 1.9.0 / lucide 1.81.0。未改根 lockfile、未升级基线。
- 数据所有权：无业务数据、无持久化、无网络请求、无凭证；纯前端展示。

## 命令

```bash
pnpm install
pnpm dev        # http://127.0.0.1:5173 开发预览
pnpm build      # 生产构建 → dist/
pnpm preview    # 预览 dist/
pnpm typecheck  # tsc --noEmit
pnpm lint       # oxlint src
```

## 验证脚本（无额外依赖，Node 内置 CDP）

- `scripts/verify-gallery.mjs`：启动 Edge headless，抓 1920×1080 / 1366×768 的浅/深截图，检查主题/Tabs/Dialog/Menu/表单/Toast 交互。
- `scripts/verify-keyboard.mjs`：用原生键盘事件验证 Dialog/Menu 的 Enter/Escape/焦点返回与 Tab 遍历。
- 证据输出：`docs/evidence/`。

## 已知限制

- 尚未嵌入 Electron（任务书 §4.4 允许独立本地预览；UI-01 再处理 Electron 集成）。
- 仅验证 Gallery 覆盖的组件；高级组件在 UI-01 按规范增量验证。
- 截图为 Edge headless 渲染，非 Electron 窗口；高 DPI 表现待 UI-01 验证。
