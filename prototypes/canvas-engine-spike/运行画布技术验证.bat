@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo.
echo ================================================
echo       JY-OS 画布引擎技术验证（UI-04-TECH）
echo ================================================
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo [环境不足] 未检测到 Node.js。请先安装 Node.js 22 LTS，再重新双击本文件。
  pause
  exit /b 2
)
node -e "const v=process.versions.node.split('.').map(Number);if(v[0]<22||(v[0]===22&&v[1]<12))process.exit(1)"
if errorlevel 1 (
  echo [环境不足] 需要 Node.js 22.12 或更高版本。脚本不会自动安装或修改系统环境。
  pause
  exit /b 2
)
where corepack >nul 2>nul
if errorlevel 1 (
  echo [环境不足] 未检测到 Corepack。请安装带 Corepack 的 Node.js 22，再重新运行。
  pause
  exit /b 2
)
call corepack pnpm --version >nul 2>nul
if errorlevel 1 (
  echo [环境不足] Corepack 无法取得 pnpm。请检查网络或按 README 手动准备 pnpm 12.23.0。
  pause
  exit /b 2
)
echo [1/3] 安装独立原型依赖（不会修改正式应用依赖）...
call corepack pnpm install --no-frozen-lockfile
if errorlevel 1 goto :failed
echo [2/3] 安装 Playwright Chromium...
call corepack pnpm exec playwright install chromium
if errorlevel 1 goto :failed
echo [3/3] 执行类型检查、Lint、单元测试、构建与交互测试...
call corepack pnpm exec node scripts/run-validation.mjs
set RESULT=%ERRORLEVEL%
echo.
if exist "UI-04-TECH-本机测试反馈.txt" echo 已生成反馈文件：UI-04-TECH-本机测试反馈.txt
pause
exit /b %RESULT%
:failed
echo.
echo [验证失败] 请检查上方错误信息。未执行的项目不会标记为通过。
pause
exit /b 1
