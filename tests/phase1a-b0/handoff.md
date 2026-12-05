# PHASE-1A B0 验证入口说明

- B0 真机验证脚本：`apps/desktop/tests/phase1a-b0-verify.mjs`
- 运行：在 `apps/desktop` 目录执行 `node tests/phase1a-b0-verify.mjs`
- 脚本启动正式入口 `scripts/dev-launch.mjs`（与 `启动 JY-OS.bat` 同一核心），通过 CDP 在真实 Electron 窗口内操作 DOM、读取布局、保存截图。
- 所有截图来自真实 Windows Electron 渲染窗口，非浏览器模拟、非静态图片生成。
