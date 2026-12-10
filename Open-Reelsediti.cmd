@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Reelsediti needs Node.js 18 or newer.
  echo Install it from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)

start "Reelsediti server" /min node server.js
timeout /t 2 /nobreak >nul
start "" "http://localhost:4173"
echo Reelsediti opened in your browser. Keep the minimized server window open.
endlocal
