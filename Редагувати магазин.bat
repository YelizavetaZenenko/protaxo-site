@echo off
chcp 65001 >nul
title ProTaxo
cd /d "%~dp0"
python -X utf8 tools\edit.py
if errorlevel 1 pause
