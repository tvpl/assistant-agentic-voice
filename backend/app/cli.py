"""App local de um comando: sobe o backend (que serve o painel) e abre o navegador.

    meeting-agent                 # sobe e abre o navegador
    meeting-agent --no-browser    # sem abrir o navegador
    meeting-agent --port 9000     # porta custom

O painel React buildado (`frontend/dist`) é servido pelo próprio backend, então um
único processo basta. Para desenvolvimento com hot-reload, use `npm run dev`.
"""
from __future__ import annotations

import argparse
import threading
import time
import webbrowser

from .config_store import build_runtime_settings


def main() -> None:
    settings = build_runtime_settings()
    parser = argparse.ArgumentParser(prog="meeting-agent", description="AI Meeting Agent (local)")
    parser.add_argument("--host", default=settings.host)
    parser.add_argument("--port", type=int, default=settings.port)
    parser.add_argument("--no-browser", action="store_true", help="não abrir o navegador")
    parser.add_argument("--reload", action="store_true", help="recarga automática (dev)")
    args = parser.parse_args()

    host = "localhost" if args.host in ("0.0.0.0", "") else args.host
    url = f"http://{host}:{args.port}"

    if not args.no_browser:
        def _open() -> None:
            time.sleep(1.5)
            try:
                webbrowser.open(url)
            except Exception:
                pass

        threading.Thread(target=_open, daemon=True).start()

    print(f"AI Meeting Agent — painel em {url}  (Ctrl+C para sair)")
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host=args.host,
        port=args.port,
        reload=args.reload,
        log_level=settings.log_level.lower(),
    )


if __name__ == "__main__":
    main()
