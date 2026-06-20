"""Aplicação FastAPI: WebSocket de tempo real + controle da IA da reunião."""
from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from .agent.engine import MeetingEngine
from .config import get_persona, get_settings
from .memory.store import MemoryStore
from .modes import AIState, Mode


class ConnectionManager:
    """Faz broadcast de eventos da IA para todos os painéis conectados."""

    def __init__(self) -> None:
        self.active: set[WebSocket] = set()

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.active.add(ws)

    def disconnect(self, ws: WebSocket) -> None:
        self.active.discard(ws)

    async def broadcast(self, message: dict[str, Any]) -> None:
        dead: list[WebSocket] = []
        for ws in list(self.active):
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


manager = ConnectionManager()


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    persona = get_persona()
    app.state.settings = settings
    app.state.persona = persona
    app.state.memory = MemoryStore(settings.data_dir)
    app.state.engine = MeetingEngine(
        persona, settings, emit=manager.broadcast, memory=app.state.memory
    )
    app.state.engine.meeting_id = app.state.memory.start_meeting()
    app.state.capture = None  # AudioCapture, criado sob demanda

    # Ingestão da base de conhecimento configurada na persona.
    paths = (persona.knowledge_base or {}).get("paths") or []
    if paths:
        try:
            from .memory.ingest import ingest_paths

            chunks = ingest_paths(paths)
            if chunks:
                app.state.memory.add_documents(chunks, source="knowledge_base")
        except Exception:
            pass

    await app.state.engine.start_rolling_summary()
    yield
    await app.state.engine.stop_rolling_summary()


app = FastAPI(title="AI Meeting Agent", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health() -> dict[str, Any]:
    persona = get_persona()
    return {
        "status": "ok",
        "ai_name": persona.name,
        "provider": persona.model.provider,
        "model": persona.model.name,
        "mode": app.state.engine.mode.value,
        "state": app.state.engine.state.value,
    }


@app.get("/api/persona")
async def persona_info() -> dict[str, Any]:
    return get_persona().model_dump()


async def handle_command(engine: MeetingEngine, msg: dict[str, Any]) -> None:
    """Processa um comando vindo do painel."""
    cmd = msg.get("command")

    if cmd == "set_mode":
        await engine.set_mode(Mode(msg["mode"]))
    elif cmd == "add_segment":
        # Entrada manual / teste sem áudio: {"speaker": "...", "text": "..."}
        await engine.add_segment(msg.get("speaker", "Participantes"), msg.get("text", ""))
    elif cmd == "request_summary":
        await engine.make_summary(msg.get("last_minutes"))
    elif cmd == "request_questions":
        await engine.make_questions(msg.get("audience", "apresentador"))
    elif cmd == "request_risks":
        await engine.make_risks()
    elif cmd == "final_summary":
        await engine.make_final_summary()
    elif cmd == "chat":
        await engine.chat(msg.get("text", ""))
    elif cmd == "propose_speech":
        await engine.propose_speech(msg.get("kind", "comentar"))
    elif cmd == "authorize_speech":
        await engine.authorize_speech(msg.get("text"))
    elif cmd == "cancel_speech":
        await engine.cancel_speech()
    elif cmd == "start_capture":
        await start_capture(engine)
    elif cmd == "stop_capture":
        await stop_capture()
    elif cmd == "save_note":
        app.state.memory.save_note(None, msg.get("kind", "insight"), msg.get("payload", {}))
        await manager.broadcast({"type": "saved", "kind": msg.get("kind", "insight")})


async def start_capture(engine: MeetingEngine) -> None:
    """Inicia a captura de áudio ao vivo (somente em máquina com áudio)."""
    if app.state.capture is not None:
        return
    try:
        from .audio.capture import AudioCapture
        from .stt.whisper_stt import WhisperTranscriber

        transcriber = WhisperTranscriber(app.state.settings)
        capture = AudioCapture(app.state.settings, transcriber)
        capture.start()
        app.state.capture = capture
        await engine.set_state(AIState.LISTENING)
        asyncio.create_task(capture.run(engine.add_segment))
    except Exception as exc:  # hardware/lib ausentes
        await manager.broadcast(
            {"type": "error", "message": f"Captura de áudio indisponível: {exc}"}
        )


async def stop_capture() -> None:
    if app.state.capture is not None:
        app.state.capture.stop()
        app.state.capture = None
        await app.state.engine.set_state(AIState.IDLE)


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket) -> None:
    await manager.connect(ws)
    engine: MeetingEngine = app.state.engine
    # Estado inicial para o painel recém-conectado.
    await ws.send_json({"type": "mode", "mode": engine.mode.value})
    await ws.send_json({"type": "state", "state": engine.state.value})
    try:
        while True:
            msg = await ws.receive_json()
            try:
                await handle_command(engine, msg)
            except Exception as exc:
                await manager.broadcast(
                    {"type": "error", "message": f"Falha ao executar comando: {exc}"}
                )
                await engine.set_state(AIState.LISTENING)
    except WebSocketDisconnect:
        manager.disconnect(ws)
    except Exception:
        manager.disconnect(ws)
