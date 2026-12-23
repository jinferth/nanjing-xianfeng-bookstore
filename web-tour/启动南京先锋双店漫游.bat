@echo off
chcp 65001 >nul
title 南京先锋书店 · 五台山总店 & 玄武湖分店 3D 双店离线漫游
cd /d "%~dp0"
echo.
echo ====================================================================
echo   南京先锋书店 · 五台山总店 ^& 玄武湖分店 — 沉浸式 3D 双店漫游
echo   本地多线程离线服务器：http://localhost:8765
echo ====================================================================
echo.
start "" "http://localhost:8765/"
python server.py
if errorlevel 1 (
  echo.
  echo [提示] 若 8765 端口已在运行，可直接刷新浏览器 http://localhost:8765/
  pause
)
