@echo off
chcp 65001 >nul
setlocal
set "SCRIPT_DIR=%~dp0"
start "" "%SCRIPT_DIR%index.html"
