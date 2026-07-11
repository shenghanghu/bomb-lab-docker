@echo off
setlocal

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\update.ps1"
if errorlevel 1 (
  echo.
  echo Bomb Lab failed to update. See the error above.
  pause
  exit /b 1
)

exit /b 0
