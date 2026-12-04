# UI-04-MENU-I18N-01 — 顶部菜单中文化报告

- 状态：**完成，等待负责人复测**
- 日期：2026-12-04
- 任务性质：小范围界面本地化修复

## 1. 基线核实与菜单来源确认

| 项 | 结果 |
|---|---|
| 当前分支 | `feat/ui-04-desktop-experience-01`（fetch 后本地与远端一致） |
| 修复前 HEAD | `38e6e83297961f0dc65e8e4b3c8993db960973ed` |
| main | `44127a3`，未动 |

**菜单来源确认**：全量搜索 `apps/desktop`（排除依赖）后，代码中**没有任何** `Menu.setApplicationMenu` / `Menu.buildFromTemplate` 等菜单定义。负责人看到的左上角英文菜单是 **Electron 原生默认菜单**（Windows 上 Electron 未设置应用菜单时自动提供）。

为"以当前实际显示的菜单为准"，我在 Electron 45.5.0 中运行时读取了默认菜单实际结构：**4 个顶层菜单 File / Edit / View / Window，共 22 项**（无 Help）。据此逐项对应，不照搬示例。

## 2. 修改文件清单与原因

| 文件 | 修改原因 |
|---|---|
| `apps/desktop/src/main/menu.ts`（新增） | 中文应用菜单模板：`Menu.buildFromTemplate` 定义 4 个中文顶层菜单，逐项 1:1 对应 Electron 默认菜单。**每项只改 label，全部保留原生 `role`**，快捷键与行为由 Electron 通过 role 自动提供；无新增/删除菜单项、无自定义 click。 |
| `apps/desktop/src/main/main.ts` | 引入 `installChineseMenu` 并在 `app.whenReady()` 中调用一次（在 `installCsp` 之后、`createWindow` 之前）。仅此 2 行，未动其他逻辑。 |
| 本报告（新增） | 交付说明。 |

未改：Canvas 引擎、节点/连线、工作台布局、其他界面、依赖、主进程安全配置、IPC、main。

## 3. 修改前后菜单名称对照

**顶层菜单（4 个）**

| 修改前 | 修改后 |
|---|---|
| File | 文件 |
| Edit | 编辑 |
| View | 视图 |
| Window | 窗口 |

**File / 文件**
| 前 | 后 |
|---|---|
| Exit | 退出 |

**Edit / 编辑**
| 前 | 后 |
|---|---|
| Undo | 撤销 |
| Redo | 重做 |
| Cut | 剪切 |
| Copy | 复制 |
| Paste | 粘贴 |
| Delete | 删除 |
| Select All | 全选 |

**View / 视图**
| 前 | 后 |
|---|---|
| Reload | 重新加载 |
| Force Reload | 强制重新加载 |
| Toggle Developer Tools | 切换开发者工具 |
| Actual Size | 实际大小 |
| Zoom In | 放大 |
| Zoom Out | 缩小 |
| Toggle Full Screen | 切换全屏 |

**Window / 窗口**
| 前 | 后 |
|---|---|
| Minimize | 最小化 |
| Zoom | 缩放 |
| Close | 关闭 |

分隔线（separator）位置与数量保持不变。

## 4. Windows 实际运行验证结果

**4.1 菜单结构验证（真实 Electron）**：将交付的 `menu.ts` 编译后在 Electron 45.5.0 中加载并运行，读取 `Menu.getApplicationMenu()`：
- 顶层：文件 / 编辑 / 视图 / 窗口（4 个，全中文）✓
- 子项：22 项全部存在，顺序与分隔线一致 ✓
- 快捷键全部保留：撤销 `CommandOrControl+Z`、重做 `Control+Y`、剪切/复制/粘贴/全选 `CommandOrControl+X/C/V/A`、重新加载 `CmdOrCtrl+R`、强制重新加载 `Shift+CmdOrCtrl+R`、开发者工具 `Ctrl+Shift+I`、实际大小 `CommandOrControl+0`、放大/缩小 `CommandOrControl+Plus/-`、全屏 `F11`、最小化 `CommandOrControl+M`、关闭 `CommandOrControl+W` ✓

**4.2 完整桌面启动验证**：通过 `启动 JY-OS.bat` 的核心路径 `dev-launch.mjs` 在干净环境启动：
- Canvas 产物自动构建就绪 ✓
- 环境检查通过 ✓
- `[APP00] DID_FINISH_LOAD elapsed_ms=1226` ✓
- Renderer 挂载、IPC ping 正常（`pong` / `win32`）✓
- 启动期间无 FATAL / OOM / ERROR ✓

**4.3 Canvas 技术体验与连线未受影响**：菜单中文化后重跑桌面连线验证（`ui04-reuse-connection-desktop-verify.mjs`）：**6/6 PASS** —— 独立 Canvas 窗口正常打开、XYFlow 无 `.dom-port`、真实鼠标拖拽 Handle 生成连线（edges 2→3）、节点未误移。

**4.4 静态检查**：typecheck 仅剩基线既有的 `moduleRegistry.ts(266)` TS2339（已确认在 R2 基线就存在，非本任务引入）；lint PASS（0 warning/error）。

## 5. 未验证事项

1. **负责人本人手动复测未进行**：本报告证据来自自动化真实 Electron 运行与菜单 API 读取，不能替代负责人目视确认与手动点击菜单展开。
2. **正式安装包（asar 打包）未验证**：验证走本地开发启动路径（`electron-forge start`），打包版本的菜单未单独验证。
3. **菜单项实际点击效果**：通过原生 `role` 提供（Electron 标准行为），未逐项手动点击验证（如"退出""最小化""切换全屏"等）；role 均来自 Electron 官方支持的类型且 typecheck 通过。
4. macOS 平台菜单未验证（本项目面向 Windows）。

## 6. Commit 与 HEAD

- 本任务 Commit：`86682c646b49c5116b5c94c6d73a0d0afb506442`（`feat(ui-04-menu-i18n-01): Electron 顶部菜单中文化（文件/编辑/视图/窗口）`）
- 分支：`feat/ui-04-desktop-experience-01`，修复前 HEAD `38e6e83`，本任务后 HEAD `86682c6`
- 推送后的远端 HEAD 以最终交付回复为准。

## 7. 停止

**UI-04-MENU-I18N-01：完成，等待负责人复测。** 未合并 main、未启动其他阶段、未改其他界面。到此停止。
