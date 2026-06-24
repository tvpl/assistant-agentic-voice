#!/usr/bin/env bash
# Builda o painel e empacota um binário do AI Meeting Agent (Linux/macOS).
# Rode na máquina/SO alvo (o binário não é cross-platform).
set -euo pipefail
cd "$(dirname "$0")/../.."   # repo root

echo "→ Build do painel (frontend/dist)…"
(cd frontend && npm ci && npm run build)

echo "→ Empacotando com PyInstaller…"
cd backend
pip install -e ".[dev,package]"
pyinstaller packaging/meeting_agent.spec --noconfirm

echo "✓ Binário em backend/dist/meeting-agent/"
