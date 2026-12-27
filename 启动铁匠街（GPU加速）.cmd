@echo off
rem Blacksmith Street - launch in a hardware-accelerated browser window.
rem Pure ASCII on purpose: cmd.exe codepage independent. Real logic lives in scripts\launch-gpu.ps1.
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\launch-gpu.ps1"
if errorlevel 1 (
  echo.
  pause
)
endlocal
