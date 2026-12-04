@echo off
chcp 65001 >nul
title An Ky - Quan tri bai viet
cd /d "%~dp0"
node admin-server.js
if errorlevel 1 pause
