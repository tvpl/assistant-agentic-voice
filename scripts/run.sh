#!/usr/bin/env bash
# App local de um comando (Linux/macOS): builda o painel (se preciso) e sobe tudo.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f frontend/dist/index.html ]; then
  echo "→ Buildando o painel (frontend/dist)…"
  (cd frontend && npm install && npm run build)
fi

cd backend
python -m pip install -e . >/dev/null
exec meeting-agent "$@"
