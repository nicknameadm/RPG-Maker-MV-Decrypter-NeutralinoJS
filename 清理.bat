@echo off
setlocal
title RPG-Maker-MV-Decrypter - Clean

rem Cleanup launcher: runs scripts\cleanup.ps1. Keeps bin\ (Neutralino runtime).
rem Keep this file pure ASCII with CRLF endings: cmd parses bytes using the console
rem code page, so non-ASCII text here would be garbled or break command parsing.

where powershell >nul 2>nul
if errorlevel 1 (
  echo   [ERROR] PowerShell was not found on this system.
  echo.
  pause
  exit /b 1
)

set "SCRIPT_DIR=%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%scripts\cleanup.ps1"
set "CLEAN_EXIT=%errorlevel%"

echo.
if not "%CLEAN_EXIT%"=="0" (
  echo   Cleanup failed ^(code %CLEAN_EXIT%^).
  pause
  exit /b %CLEAN_EXIT%
)

echo   Cleanup finished.
rem Success: exit automatically so the window closes by itself.
rem Failure: pause above so the error message stays visible.
exit /b 0
