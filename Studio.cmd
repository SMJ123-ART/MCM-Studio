@echo off
setlocal
cd /d "%~dp0"
py -X utf8 launch.py
if errorlevel 1 pause

