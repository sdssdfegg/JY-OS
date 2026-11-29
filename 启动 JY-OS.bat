@echo off
setlocal
chcp 65001 >nul
title JY-OS 启动器

echo.
echo ========================================
echo           JY-OS 一键启动
echo ========================================
echo.

cd /d "%~dp0apps\desktop"
if errorlevel 1 (
  echo [错误] 找不到 apps\desktop 目录。
  goto :failed
)

where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 Node.js。请安装 Node.js 22.12.0 或更高版本。
  goto :failed
)

where pnpm >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 pnpm。请先启用 Corepack 并安装项目要求的 pnpm 版本。
  goto :failed
)

node scripts\dev-launch.mjs
set "EXIT_CODE=%ERRORLEVEL%"
if not "%EXIT_CODE%"=="0" (
  echo.
  echo [错误] JY-OS 启动失败，退出代码：%EXIT_CODE%
  goto :failed
)

echo.
echo JY-OS 已正常退出。
goto :end

:failed
echo.
echo 请根据上方提示处理问题后重新双击启动。
:end
echo.
pause
endlocal
