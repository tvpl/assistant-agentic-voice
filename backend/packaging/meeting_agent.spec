# PyInstaller spec — empacota o AI Meeting Agent (backend + painel) num binário.
#
# Rode a partir de backend/ (após buildar o painel em frontend/dist):
#   pip install -e ".[dev,package]"
#   cd frontend && npm ci && npm run build && cd ../backend
#   pyinstaller packaging/meeting_agent.spec
#
# Gera dist/meeting-agent (onedir). O painel (frontend/dist) e as personas são
# embutidos; o backend os localiza via sys._MEIPASS (ver app/main._find_ui_dir).
#
# Observação honesta: a build "núcleo" cobre o copiloto em texto (Anthropic/OpenAI/
# OpenAI-compatible). Os extras pesados (faster-whisper, soundcard, piper) exigem
# hooks/coleta adicionais e aumentam muito o tamanho — habilite conforme o uso.
from pathlib import Path

from PyInstaller.utils.hooks import collect_data_files, collect_submodules

ROOT = Path(SPECPATH).resolve().parent  # backend/
REPO = ROOT.parent

hiddenimports = (
    collect_submodules("app")
    + collect_submodules("uvicorn")
    + ["anthropic", "openai", "httpx"]
)

datas = [
    (str(REPO / "frontend" / "dist"), "frontend/dist"),
    (str(ROOT / "personas"), "personas"),
]
datas += collect_data_files("uvicorn")

a = Analysis(
    [str(ROOT / "app" / "cli.py")],
    pathex=[str(ROOT)],
    binaries=[],
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    runtime_hooks=[],
    excludes=[],
)
pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, [], exclude_binaries=True, name="meeting-agent", console=True)
coll = COLLECT(exe, a.binaries, a.datas, name="meeting-agent")
