@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (python ppt_remote.py index.html) else (py ppt_remote.py index.html)
pause
