@echo off
setlocal
cd /d "%~dp0"
py -X utf8 -m tribody.simulation
if errorlevel 1 pause
