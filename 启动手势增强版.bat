@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 星光圣诞树 · 本地服务

where node >nul 2>nul
if %errorlevel%==0 (
  echo 正在启动本地服务（高精度手势引擎需要 http 环境）...
  node "tools\serve.mjs" 8765 --open
  goto :eof
)

where python >nul 2>nul
if %errorlevel%==0 (
  echo 未找到 node，改用 python 启动本地服务...
  start "" /b powershell -NoProfile -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:8765/index.html'"
  python -m http.server 8765 --bind 127.0.0.1
  goto :eof
)

echo 没有找到 node 或 python，无法启动本地服务。
echo 将直接打开 index.html：画面、音乐、照片 DIY、内置手势引擎都能正常使用，
echo 只是「高精度手势引擎」不可用。
start "" "%~dp0index.html"
