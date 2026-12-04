@echo off
title FootFlow - Internal Operations Suite
cd /d "%~dp0"

echo ==================================================
echo   Starting FootFlow (PostgreSQL + API + Web UI)
echo   URL: http://localhost:3000
echo   Close this window or press Ctrl+C to stop.
echo ==================================================

start "" /min powershell -NoProfile -ExecutionPolicy Bypass -Command "for ($i=0; $i -lt 45; $i++) { try { $r = Invoke-WebRequest -Uri 'http://localhost:3000' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { Start-Process 'http://localhost:3000'; break } } catch {}; Start-Sleep -Seconds 1 }"

call npm start
