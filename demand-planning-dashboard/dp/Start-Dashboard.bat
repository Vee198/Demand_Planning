@echo off
REM ============================================================
REM  Start-Dashboard.bat
REM  Double-click this file to run the Demand Planning Dashboard
REM  on THIS computer only. No Cloudflare, no internet needed.
REM  (Since 30 Sep 2026 - company data must stay inside the company.)
REM
REM  IMPORTANT: this file must stay ASCII-only. Windows .bat files
REM  cannot reliably hold UTF-8 Thai text - cmd can split the bytes
REM  and try to run the fragments as commands. Keep this English.
REM
REM  What it does:
REM    1. Checks Node.js (needs v22.5 or newer - uses built-in SQLite)
REM    2. Installs dependencies on first run (npm install)
REM    3. Starts server\local-server.mjs  ->  http://localhost:8787
REM    4. Opens the dashboard in your default browser
REM       (skipped with:  Start-Dashboard.bat nobrowser  - used by RUN.bat of the bot)
REM
REM  Data file : data\dp.sqlite   (first run imports backup.sql)
REM  Backups   : data\backups\dp-YYYY-MM-DD.sqlite (daily, keeps 14)
REM  Keep this window open while you use the dashboard.
REM  Start this BEFORE RUN.bat of Auto_Approve_Odoo (the bot sends
REM  Odoo data to http://localhost:8787).
REM ============================================================

setlocal
cd /d "%~dp0"

echo.
echo ============================================================
echo   Demand Planning Dashboard - local (this PC only)
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not found. Install Node.js LTS from https://nodejs.org
  echo         then close this window and double-click Start-Dashboard.bat again.
  pause
  exit /b 1
)

set "NODEFLAGS=--disable-warning=ExperimentalWarning"
node %NODEFLAGS% -e "require('node:sqlite')" >nul 2>nul
if errorlevel 1 (
  set "NODEFLAGS=--experimental-sqlite --no-warnings"
)
node %NODEFLAGS% -e "require('node:sqlite')" >nul 2>nul
if errorlevel 1 (
  echo [ERROR] This Node.js is too old. It needs Node.js 22.5 or newer.
  node -v
  echo         Install the current LTS from https://nodejs.org then try again.
  pause
  exit /b 1
)

if not exist "node_modules\hono" (
  echo First run - installing dependencies, this can take a minute...
  call npm install --omit=dev --no-audit --no-fund
  if errorlevel 1 (
    echo [ERROR] npm install failed. See the messages above.
    pause
    exit /b 1
  )
)

echo Opening the dashboard in your browser in a few seconds...
echo   URL: http://localhost:8787
echo.
echo Leave THIS window open while you use the dashboard.
echo Close it (or press Ctrl+C) when you are done.
echo.

if /i not "%~1"=="nobrowser" start /min "" cmd /c "timeout /t 3 >nul & start "" "http://localhost:8787""

node %NODEFLAGS% server\local-server.mjs

echo.
echo Dashboard stopped.
pause
