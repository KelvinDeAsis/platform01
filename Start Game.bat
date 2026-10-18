@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required to run this game. Install Node.js, then open this file again.
  pause
  exit /b 1
)
start "" "http://127.0.0.1:4178"
node server.mjs
pause
