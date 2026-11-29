@echo off
setlocal
chcp 65001 >nul
title JY-OS Launcher

echo.
echo ========================================
echo              JY-OS Launcher
echo ========================================
echo.

cd /d "%~dp0apps\desktop"
if errorlevel 1 (
  echo [ERROR] Cannot find apps\desktop.
  goto :failed
)

where.exe node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found. Install Node.js 22.12.0 or later.
  goto :failed
)

where.exe pnpm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] pnpm was not found. Enable Corepack and install the required pnpm version.
  goto :failed
)

node scripts\dev-launch.mjs
set "EXIT_CODE=%ERRORLEVEL%"
if not "%EXIT_CODE%"=="0" (
  echo.
  echo [ERROR] JY-OS failed to start. Exit code: %EXIT_CODE%
  goto :failed
)

echo.
echo JY-OS has exited.
goto :end

:failed
echo.
echo Check the messages above, fix the issue, and run this launcher again.
:end
echo.
pause
endlocal
