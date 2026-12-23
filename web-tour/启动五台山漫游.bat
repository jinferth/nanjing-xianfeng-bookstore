@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================================
echo   南京先锋书店 · 五台山总店 沉浸式 3D 漫游 (本地离线服务)
echo   地址: http://localhost:8765
echo ============================================================
echo.
start /b "" python server.py
timeout /t 1 /nobreak >nul
start "" "http://localhost:8765"
echo 服务已启动！请保持本窗口开启，关闭窗口将停止本地漫游服务。
echo 如果浏览器未自动弹出，请手动访问: http://localhost:8765
echo.
pause >nul
