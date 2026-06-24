@echo off
REM App local de um comando (Windows): builda o painel (se preciso) e sobe tudo.
setlocal
cd /d "%~dp0\.."

if not exist "frontend\dist\index.html" (
  echo Buildando o painel (frontend/dist)...
  pushd frontend
  call npm install
  call npm run build
  popd
)

cd backend
python -m pip install -e . >nul
meeting-agent %*
