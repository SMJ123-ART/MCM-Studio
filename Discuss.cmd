@echo off
setlocal
cd /d "%~dp0"
py -X utf8 launch.py --discuss
if errorlevel 1 pause

