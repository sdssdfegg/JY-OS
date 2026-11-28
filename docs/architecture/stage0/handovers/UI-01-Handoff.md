# UI-01 交付 Handoff — 正式桌面工作台外壳

- 工作包：UI-01（正式 Electron 工作台外壳）
- 基线：`44127a3ae7f25307af3844c178a6c0063eb3f68a`（main）
- 执行日期：2026-11-28
- 功能分支：`feat/ui-01-workbench-shell`
- **结论：正式工作台已落地并通过真实 Electron 交互验证（UI-01 26/26 PASS、APP-00 回归 10/10 PASS）；Forge package 成功。** 打包产物运行仍为 NOT VERIFIED（当前环境限制，与已验收 WP-01 同症状），未伪造 PASS。等待负责人验收。

## 1. 实际实现内容

- 左侧主导航：四组（工作区 / 创作工具 / 智能与扩展 / 资源）+ 底部设置，**共 11 项**：工作台 1、创作工具 5（AI 画布/图像生成/视频生成/AI 换装/详情页创作）、智能与扩展 3（Agent/Skills/MCP）、资源 1（资产库）、设置 1。图标统一 lucide-react；支持折叠/展开（224px ↔ 64px），折叠图标有 aria-label 与 Tooltip；点击切换页面并更新选中态。面包屑分组从 `NAV_GROUPS` 动态查找（设置归入"系统"），非硬编码。
- 顶部工具栏：页面标题 + 面包屑、主题切换、右侧面板显隐；高度 56px。
- 中央工作台首页：欢迎区、创作工具入口（5）、智能能力入口（3）、真实空状态"还没有工作区"；所有未接入入口带"规划中"标记。
- 占位页：所有未实现模块进入明确标注"该模块尚未接入，后续阶段开放。"的页面。
- 右侧上下文面板：标题"上下文"、真实空状态"选择内容后，这里将显示相关信息。"、当前页面说明；宽 300px。
- 主题：浅/深完整，偏好持久化到 localStorage（仅 UI 偏好，无敏感数据）；导航折叠和面板状态同样持久化。
- APP-00 Ping API 保留：启动时静默真实 IPC 往返，结果写入 data 属性与日志（无假按钮）。

## 2. 正式目录结构（apps/desktop 内）

```
src/main/main.ts                        # 仅修改 window-all-closed: win32 -> darwin
src/preload/preload.ts                  # 未改（禁止范围）
src/shared/contracts.ts                 # 未改（禁止范围）
src/renderer/
  main.tsx                              # 挂载 + tokens.css + Ping 回归
  App.tsx                               # shell 组合
  styles/tokens.css                     # 唯一正式 Token 来源（UI-00 迁移）
  components/ui/primitives.tsx          # Button/IconButton/Badge（UI-00 迁移）
  components/shell/{Sidebar,Toolbar,ContextPanel}.tsx
  pages/{WorkbenchPage,PlaceholderPage}.tsx
  state/{navigation,preferences}.ts
  types/navigation.ts
  vite-env.d.ts
vite.renderer.config.ts                  # 接入 @tailwindcss/vite
package.json / pnpm-lock.yaml            # 增加授权依赖
README.md                                # 新增模块说明
evidence/                                # 验证脚本、日志、9 张截图
```

## 3. UI-00 迁移与依赖

- 从 `prototypes/ui-design-system` 迁移：`tokens.css`、`primitives.tsx`（Button/IconButton/Badge）、Tooltip 用法（Base UI）。
- 正式 Token 唯一来源：`apps/desktop/src/renderer/styles/tokens.css`；保留 UI-00-R1B 全部语义 Token；仅将 `--jy-w-context` 从 224px 调整为 300px（工作台参考 280–320），并移除 Gallery 专用的 `h-jy-shell-demo` utility。
- Tailwind v4 通过 Vite 官方插件 `@tailwindcss/vite` 接入（非仅复制 CSS）。
- 新增依赖（版本严格按任务书，无升级）：`@base-ui/react@1.9.0`、`lucide-react@1.81.0`、`tailwindcss@4.3.5`、`@tailwindcss/vite@4.3.5`；React/TS/Vite/Electron/Forge 版本沿用。
- 未修改任何 prototype 文件；正式运行时不引用 `prototypes/**`。

## 4. APP-00 两处精确维护

- `src/main/main.ts`：`window-all-closed` 由 `process.platform !== 'win32'` 改为 `!== 'darwin'`（Windows 关闭窗口后正常退出）。未改安全逻辑。
- `evidence/app00-dev-verify.mjs`：改为从 `import.meta.url` 推导项目目录、使用 `process.execPath` 与项目内工具入口、仅终止自己启动的 PID、禁止 `taskkill /IM electron.exe`、不覆盖已有 CDP.flag 且只清理自己创建的 flag。修正后重跑 10/10 PASS。

## 5. 测试命令与退出码（本机实测）

| 命令 | 结果 |
|---|---|
| `pnpm install` | exit 0（lockfile 同步，版本精确） |
| `pnpm typecheck` | exit 0 |
| `pnpm lint` | exit 0（0 warnings / 0 errors） |
| `pnpm build` | **脚本不存在**（exit 1，如实记录；Forge package 内含完整 Vite build） |
| `pnpm package` | exit 0（产物 `out-ui01/JYOS-Desktop-win32-x64/JYOS-Desktop.exe`，app.asar 60.6 MB） |
| `node evidence/app00-dev-verify.mjs` | exit 0，PASS 10 / FAIL 0 |
| `node evidence/ui01-workbench-verify.mjs` | exit 0，PASS 26 / FAIL 0 |

标准 Forge `pnpm start` 在当前非 TTY 环境仍未自动启动 renderer dev server（APP-00 已知症状）；验证采用任务书允许的显式 Vite server + Electron 备用路径，**未伪装成 pnpm start 通过**。

## 6. 真实 Electron 交互验证（`evidence/ui01-workbench-verify.jsonl`，26/26 PASS）

工作台首屏（8 入口 + 真实空状态）、导航到占位页（标题同步/选中态/占位文案）、返回工作台、入口卡片跳转占位页、折叠（224→64）/展开（224）、上下文面板显隐、主题切换与刷新持久化、无未命名按钮、无横向溢出、APP-00 Ping 回归。

**验收修正补充验证（26 项中新增 10 项）**：
- 面包屑分组从 `NAV_GROUPS` 动态查找（不再按 id 三元硬编码）：工作台→工作区、Agent→智能与扩展、资产库→资源、设置→系统，4/4 PASS（U11）。
- 真实 Electron 原生 Tab 键盘焦点验证（CDP `Input.dispatchKeyEvent`，非 CSS 静态检查）：导航按钮、顶部主题/上下文图标按钮、工作台入口卡片均获得焦点且 `:focus-visible` 为真；36 个焦点样本全部有可见指示（outline 或 ring）、0 次焦点丢失到 body（U12–U16）。

六张真实 Electron 截图（`evidence/ui01-workbench-*.png`）：1920×1080 Light/Dark、1366×768 Light/Dark、1280×720 Light/Dark，每张记录分辨率、主题、采集方式（CDP Page.captureScreenshot on real Electron window）与 Git HEAD。

`evidence/app00-dev-verify.jsonl` 10/10 PASS：脚本 CDP.flag 处理已修正——已有 flag 时读取其有效端口连接、不覆盖不删除（实测运行前后 flag 内容均为 `9344`）；无 flag 时创建自己的并在结束时只删除自己的；无 `taskkill /IM`，仅终止自身启动的 PID。

## 7. 治理文档

- `AGENTS.md`：Stage 1 状态、允许/禁止目录更新、锁文件规则修正（每个独立 pnpm 项目一份 lockfile）、Git 功能分支推送规则。
- `README.md`：项目状态更新（正式入口 apps/desktop、APP-00/UI-00/UI-01/WP-01/WP-02～05 状态）。
- 新增 `docs/architecture/stage1/STAGE1-TRANSITION.md`：转换决策记录，未修改 v0.1 冻结基线。

## 8. 修改文件清单（提交前 `git diff --cached --stat` 审查）

仅 `apps/desktop/**`、`AGENTS.md`、`README.md`、`docs/architecture/stage1/**`、`docs/architecture/stage0/handovers/UI-01-Handoff.md`。无 `prototypes/**`、无根 package/workspace/lockfile、无 preload/contracts/IPC/CSP 改动。

## 9. Git 记录

- 基线 `main` = `44127a3ae7f25307af3844c178a6c0063eb3f68a`；功能分支 `feat/ui-01-workbench-shell`（从该基线创建，未新建其他分支）。
- **实现提交**：`5a1ab67`（feat(ui-01): 在 apps/desktop 落地正式桌面工作台外壳并迁移 UI-00 设计系统）。
- **后续提交**：`2601e1a`（回填提交与推送记录）、`b022591`（四项验收修正：面包屑动态分组、键盘焦点验证、APP-00 CDP flag 处理、Handoff 数量）。
- **最终 HEAD**：以交付后 `git rev-parse HEAD` 实测为准；本轮文档与脚本修正提交为 `a6e7d77c2633c3d804e8562fd8a2635a662ca5b4`（之后可能有仅回填 HEAD 的文档同步提交）。
- 当前功能分支**领先 `main` 5 个提交**（实现提交 `5a1ab67` + 后续 `2601e1a`、`b022591`、`a6e7d77` 及最终 HEAD 同步提交；以最终 `git rev-list --count main..HEAD` 为准）。
- `main` 与 `origin/main` 均保持 `44127a3`，**未被修改、未推送、未合并**；仅推送 `origin/feat/ui-01-workbench-shell`。
- 最终 `git status --porcelain` 为空（构建产物 `.vite/` 与 `out-ui01/` 未纳入提交）。

## 10. 未验证项 / 风险 / 未完成

- **打包产物运行 NOT VERIFIED**：当前 GUI 会话下打包 exe 立即退出（crashpad 错误），已验收 WP-01 打包产物同症状，属环境限制；未伪造 PASS，未降低安全配置。
- Forge `pnpm start` 自动启动 renderer dev server 在非 TTY 环境失效（APP-00 已知）；用备用路径验证，产品代码无需改动。
- 打包使用构建期 shim 从本地已校验缓存提供 `SHASUMS256.txt`（网络限制），shim 不在仓库；二进制 SHA-256 与官方一致。
- 未做 UI-02、WP-02～WP-05；未接入图像/视频/Agent/MCP/换装/计费业务。
- 六张截图为 Electron 视口截图（非独立窗口外壳截图）。

## 11. 停止

提交并推送功能分支后立即停止，等待 ChatGPT 验收；不合并 main、不启动 UI-02 或 WP-02～WP-05。
