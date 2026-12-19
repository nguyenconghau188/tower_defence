@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0windows\build.ps1" %*
if errorlevel 1 (
  echo Build failed.
  pause
  exit /b 1
)
echo See artifacts\windows
pause
