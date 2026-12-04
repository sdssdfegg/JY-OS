@echo off
chcp 65001 >nul
setlocal EnableExtensions
cd /d "%~dp0"
set "FEEDBACK=%UI04_FEEDBACK_FILE%"
if not defined FEEDBACK set "FEEDBACK=UI-04-TECH-R1-本机测试反馈.txt"
set "NODE_VERSION=NOT CHECKED"
set "PNPM_VERSION=NOT CHECKED"
set "WINDOWS_VERSION=NOT CHECKED"
for /f "delims=" %%V in ('ver') do set "WINDOWS_VERSION=%%V"
set "WINDOWS_ARCH=%PROCESSOR_ARCHITECTURE%"
set "PNPM_CMD=pnpm"
set "STAGE=启动"
set "EXIT_CODE=0"
> "%FEEDBACK%" echo [UI-04-TECH-R1 本机验证反馈]
>> "%FEEDBACK%" echo 开始时间：%DATE% %TIME%
>> "%FEEDBACK%" echo 目录：%CD%
>> "%FEEDBACK%" echo Windows：%WINDOWS_VERSION%
>> "%FEEDBACK%" echo 架构：%WINDOWS_ARCH%
>> "%FEEDBACK%" echo.
if /i "%~1"=="--self-test-failure" (
  set "STAGE=模拟失败路径自测"
  set "EXIT_CODE=42"
  goto :failed
)
echo.
echo ================================================
echo       JY-OS 画布引擎技术验证（UI-04-TECH-R1）
echo ================================================
echo.
set "STAGE=检查 Node.js"
where node >nul 2>nul
if errorlevel 1 (set "EXIT_CODE=2"&goto :failed)
node -e "const v=process.versions.node.split('.').map(Number);if(v[0]<22||(v[0]===22&&v[1]<12))process.exit(1)"
if errorlevel 1 (set "EXIT_CODE=2"&goto :failed)
for /f "delims=" %%V in ('node --version') do set "NODE_VERSION=%%V"
set "STAGE=检查 pnpm"
where pnpm >nul 2>nul
if errorlevel 1 (
  set "STAGE=检查 Corepack"
  where corepack >nul 2>nul
  if errorlevel 1 (set "EXIT_CODE=2"&goto :failed)
  set "PNPM_CMD=corepack pnpm"
)
for /f "delims=" %%V in ('call %PNPM_CMD% --version') do set "PNPM_VERSION=%%V"
if errorlevel 1 (set "EXIT_CODE=2"&goto :failed)
set "STAGE=冻结锁文件安装"
echo [1/3] 按 pnpm-lock.yaml 冻结安装依赖...
call %PNPM_CMD% install --frozen-lockfile
if errorlevel 1 (set "EXIT_CODE=%ERRORLEVEL%"&goto :failed)
set "STAGE=安装 Playwright Chromium"
echo [2/3] 安装 Playwright Chromium...
call %PNPM_CMD% exec playwright install chromium
if errorlevel 1 (set "EXIT_CODE=%ERRORLEVEL%"&goto :failed)
set "STAGE=执行 Typecheck Lint Unit Build Playwright"
echo [3/3] 执行类型检查、Lint、单元测试、构建和交互测试...
if /i "%~1"=="--skip-e2e" (
  set "UI04_SKIP_E2E=1"
  echo [CI 模式] 跳过重复 Playwright（独立步骤已执行完整 38 项测试）
)
call %PNPM_CMD% exec node scripts/run-validation.mjs
set "EXIT_CODE=%ERRORLEVEL%"
if not "%EXIT_CODE%"=="0" goto :failed
echo.
echo 验证结束。反馈文件：%FEEDBACK%
echo 详细日志：artifacts\ui04-tech-run.log
if defined GITHUB_ACTIONS exit /b 0
if defined CI exit /b 0
pause
exit /b 0

:failed
>> "%FEEDBACK%" echo 失败时间：%DATE% %TIME%
>> "%FEEDBACK%" echo 失败阶段：%STAGE%
>> "%FEEDBACK%" echo Exit Code：%EXIT_CODE%
>> "%FEEDBACK%" echo Node：%NODE_VERSION%
>> "%FEEDBACK%" echo pnpm：%PNPM_VERSION%
>> "%FEEDBACK%" echo Windows：%WINDOWS_VERSION%
>> "%FEEDBACK%" echo 架构：%WINDOWS_ARCH%
if /i "%STAGE%"=="模拟失败路径自测" (
  >> "%FEEDBACK%" echo SELFTEST_EXIT_CODE=42
)
>> "%FEEDBACK%" echo 状态：FAIL；尚未执行的检查不会标记为 PASS。
>> "%FEEDBACK%" echo.
echo.
echo [验证失败] 阶段：%STAGE%
echo 已生成反馈文件：%FEEDBACK%
if defined GITHUB_ACTIONS exit /b %EXIT_CODE%
if defined CI exit /b %EXIT_CODE%
pause
exit /b %EXIT_CODE%
