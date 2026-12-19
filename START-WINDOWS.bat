@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title Lammah - Start Windows
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0bootstrap-windows.ps1"
if errorlevel 1 (
  echo.
  echo Could not start. Please read the error above.
  pause
)
endlocal
