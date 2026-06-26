@echo off
REM Builda o painel e empacota um binário do AI Meeting Agent (Windows).
setlocal
cd /d "%~dp0\..\.."

echo Build do painel (frontend/dist)...
pushd frontend
call npm ci
call npm run build
popd

echo Empacotando com PyInstaller...
cd backend
pip install -e ".[dev,package]"
pyinstaller packaging\meeting_agent.spec --noconfirm

echo Binario em backend\dist\meeting-agent\
