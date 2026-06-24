"""Aplicação FastAPI: WebSocket de tempo real + controle da IA da reunião."""
from __future__ import annotations

import asyncio
import os
import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path
from datetime import datetime
from typing import Any

from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse, Response
from pydantic import BaseModel

from .agent.engine import MeetingEngine
from .config import BACKEND_DIR, Settings, get_settings, load_persona
from .config_store import (
    ConfigPatch,
    build_runtime_settings,
    load_overrides,
    merge_overrides,
    public_config,
    write_overrides,
)
from .logging_config import get_logger, setup_logging
from .memory.store import MemoryStore
from .modes import AIState, Mode
from .ratelimit import TokenBucket

logger = get_logger("api")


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
    settings = build_runtime_settings()
    setup_logging(settings.log_level)
    persona = load_persona(settings)
    app.state.config_overrides = load_overrides(settings.data_dir)
    logger.info(
        "Iniciando AI Meeting Agent — persona=%s provider=%s model=%s",
        persona.name,
        persona.model.provider,
        persona.model.name,
    )
    # Aviso claro se a API key do provedor escolhido estiver ausente.
    key = (
        settings.anthropic_api_key
        if persona.model.provider == "anthropic"
        else settings.openai_api_key
    )
    if not key:
        logger.warning(
            "API key de %s ausente — chamadas de LLM vão falhar até configurar o .env",
            persona.model.provider,
        )
    app.state.settings = settings
    app.state.persona = persona
    app.state.memory = MemoryStore(settings.data_dir, ephemeral=settings.ephemeral)
    if settings.ephemeral:
        logger.info("Modo efêmero ativo — nada será persistido em disco.")
    app.state.engine = MeetingEngine(
        persona, settings, emit=manager.broadcast, memory=app.state.memory
    )
    # Retoma a reunião mais recente (se recente e com transcrição) — sobrevive a
    # restart. Caso contrário, inicia uma nova.
    RESUME_WINDOW_S = 12 * 3600
    last = app.state.memory.latest_meeting()
    segs = app.state.memory.segments_for_meeting(last["id"]) if last else []
    if last and segs and (time.time() - last["started_at"]) < RESUME_WINDOW_S:
        app.state.engine.meeting_id = last["id"]
        app.state.engine.load_transcript(segs)
        logger.info("Retomando reunião #%s (%d segmentos)", last["id"], len(segs))
    else:
        app.state.engine.meeting_id = app.state.memory.start_meeting()
    app.state.capture = None  # AudioCapture, criado sob demanda

    # Ingestão da base de conhecimento configurada na persona.
    paths = (persona.knowledge_base or {}).get("paths") or []
    if paths:
        try:
            from .memory.ingest import ingest_paths

            chunks = ingest_paths(paths)
            if chunks:
                n = app.state.memory.add_documents(chunks, source="knowledge_base")
                logger.info("Base de conhecimento ingerida: %d trecho(s)", n)
        except Exception:
            logger.exception("Falha ao ingerir a base de conhecimento")

    await app.state.engine.start_rolling_summary()
    yield
    await app.state.engine.stop_rolling_summary()


app = FastAPI(title="AI Meeting Agent", version="0.1.0", lifespan=lifespan)
_origins = [o.strip() for o in get_settings().allowed_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins or ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def api_key_middleware(request: Request, call_next):
    """Auth opcional do REST: se `api_key` estiver definida, exige X-API-Key
    (header) ou `?key=` (query, p/ downloads). Não afeta o WebSocket."""
    # Auth só protege a API; o shell estático da UI carrega sem chave (e então
    # usa a chave configurada para chamar /api).
    if not request.url.path.startswith("/api"):
        return await call_next(request)
    state_settings = getattr(request.app.state, "settings", None)
    key = state_settings.api_key if state_settings else get_settings().api_key
    if key:
        provided = request.headers.get("x-api-key") or request.query_params.get("key")
        if provided != key:
            return JSONResponse(
                {"detail": "API key inválida ou ausente."}, status_code=401
            )
    return await call_next(request)


@app.get("/api/health")
async def health() -> dict[str, Any]:
    persona = app.state.persona
    settings = app.state.settings
    engine = app.state.engine
    connector = app.state.capture
    capturing = bool(connector.status().get("active")) if connector else False
    return {
        "status": "ok",
        "ai_name": persona.name,
        "provider": persona.model.provider,
        "model": persona.model.name,
        "base_url": persona.model.base_url or None,
        "connector": settings.meeting_connector,
        "mode": engine.mode.value,
        "state": engine.state.value,
        "capturing": capturing,
        "segments": len(engine.transcript),
        "meeting_id": engine.meeting_id,
        "usage": engine.usage_metrics(),
    }


@app.get("/api/metrics")
async def metrics() -> dict[str, Any]:
    """Observabilidade: uso do LLM (tokens/latência) e tamanho da reunião atual."""
    engine: MeetingEngine = app.state.engine
    return {
        "meeting_id": engine.meeting_id,
        "segments": len(engine.transcript),
        "mode": engine.mode.value,
        "state": engine.state.value,
        "llm": engine.usage_metrics(),
    }


@app.get("/api/persona")
async def persona_info() -> dict[str, Any]:
    return app.state.persona.model_dump()


# --- configuração em runtime ------------------------------------------------
@app.get("/api/config")
async def get_config() -> dict[str, Any]:
    """Config editável atual (segredos mascarados)."""
    return public_config(app.state.settings, app.state.persona)


@app.post("/api/config")
async def update_config(patch: ConfigPatch) -> dict[str, Any]:
    """Valida, persiste e aplica a nova config ao vivo (sem reiniciar)."""
    settings: Settings = app.state.settings
    overrides = merge_overrides(app.state.config_overrides, patch.to_overrides())
    app.state.config_overrides = overrides
    if not settings.ephemeral:
        write_overrides(settings.data_dir, overrides)

    new_settings = Settings(**overrides) if overrides else Settings()  # type: ignore[arg-type]
    new_persona = load_persona(new_settings)
    app.state.settings = new_settings
    app.state.persona = new_persona
    app.state.engine.rebuild_provider(new_persona, new_settings)
    logger.info(
        "Config atualizada — provider=%s model=%s connector=%s",
        new_persona.model.provider,
        new_persona.model.name,
        new_settings.meeting_connector,
    )
    return {"ok": True, "config": public_config(new_settings, new_persona)}


@app.post("/api/config/test-llm")
async def test_llm() -> dict[str, Any]:
    """Faz uma chamada curta ao provedor atual para validar URL/chave/modelo."""
    from .llm import build_provider
    from .llm.base import Message

    persona = app.state.persona
    settings: Settings = app.state.settings
    try:
        provider = build_provider(persona, settings)
        resp = await provider.complete(
            "Você é um verificador de conexão. Responda apenas: ok",
            [Message(role="user", content="responda 'ok'")],
        )
        return {
            "ok": True,
            "provider": persona.model.provider,
            "model": persona.model.name,
            "sample": (resp.text or "").strip()[:80],
        }
    except Exception as exc:  # noqa: BLE001 — devolve o erro para a UI
        logger.warning("Teste de LLM falhou: %s", exc)
        return {"ok": False, "error": str(exc)}


# --- dispositivos de áudio --------------------------------------------------
@app.get("/api/audio/devices")
async def audio_devices() -> dict[str, Any]:
    """Lista dispositivos de entrada/saída para a tela de configuração."""
    from .audio.devices import list_devices

    return list_devices()


class TranscriptIngest(BaseModel):
    speaker: str = "Participantes"
    text: str
    is_final: bool = True


@app.post("/api/transcript/ingest")
async def transcript_ingest(body: TranscriptIngest) -> dict[str, Any]:
    """Injeta transcrição vinda de uma fonte externa de áudio/STT.

    Ponto de integração para o serviço de *app-hosted media* do bot do Teams (ou
    qualquer STT externo): ele transcreve o áudio dos participantes e posta aqui,
    alimentando o mesmo pipeline da captura local. Ver docs/teams_media.md.
    """
    await app.state.engine.on_transcription(body.speaker, body.text, body.is_final)
    return {"ok": True}


@app.post("/api/audio/test-output")
async def audio_test_output() -> dict[str, Any]:
    """Toca um tom curto no dispositivo de saída de voz configurado."""
    device = app.state.settings.tts_output_device or None
    try:
        from .audio.devices import play_test_tone

        await asyncio.get_running_loop().run_in_executor(None, play_test_tone, device)
        return {"ok": True, "device": device}
    except Exception as exc:  # noqa: BLE001
        logger.info("Teste de saída de áudio indisponível: %s", exc)
        return {"ok": False, "device": device, "error": str(exc)}


def _render_ata_markdown(meeting: dict[str, Any], final: dict[str, Any] | None,
                         transcript: str) -> str:
    """Monta a ata da reunião em Markdown a partir da memória + transcrição."""
    started = datetime.fromtimestamp(meeting["started_at"]).strftime("%d/%m/%Y %H:%M")
    title = meeting.get("title") or f"Reunião #{meeting['id']}"
    out: list[str] = [f"# {title}", "", f"_{started}_", ""]

    if final:
        if final.get("resumo_executivo"):
            out += ["## Resumo executivo", "", final["resumo_executivo"], ""]

        def _bullets(header: str, items: Any) -> None:
            items = items or []
            if items:
                out.append(f"## {header}")
                out.append("")
                for it in items:
                    if isinstance(it, dict):  # ex.: próximas ações com responsável
                        acao = it.get("acao") or it.get("item") or ""
                        resp = it.get("responsavel")
                        out.append(f"- {acao}" + (f" — **{resp}**" if resp else ""))
                    else:
                        out.append(f"- {it}")
                out.append("")

        _bullets("Decisões", final.get("decisoes"))
        _bullets("Próximas ações", final.get("proximas_acoes"))
        _bullets("Riscos", final.get("riscos"))
        _bullets("Pendências", final.get("pendencias"))
        _bullets("Perguntas futuras", final.get("perguntas_futuras"))

        score = final.get("score")
        if isinstance(score, dict) and score.get("nota_geral") is not None:
            out += ["## Score de qualidade", "", f"**{score['nota_geral']}/100** — "
                    f"{score.get('justificativa', '')}", ""]
    else:
        out += ["_Ata final ainda não gerada — exportando a transcrição._", ""]

    if transcript.strip():
        out += ["## Transcrição", "", "```", transcript, "```", ""]
    return "\n".join(out)


@app.get("/api/meeting/{meeting_id}/export")
async def export_meeting(meeting_id: int, format: str = "md") -> Response:
    """Exporta a ata/transcrição de uma reunião (Markdown)."""
    mem: MemoryStore = app.state.memory
    engine: MeetingEngine = app.state.engine
    meeting = mem.get_meeting(meeting_id)
    if not meeting:
        return PlainTextResponse("Reunião não encontrada.", status_code=404)

    finals = mem.notes_for_meeting(meeting_id, ["final"], limit=1)
    final = finals[0]["payload"] if finals else None
    # Inclui a transcrição ao vivo se for a reunião em andamento.
    transcript = engine._transcript_text() if meeting_id == engine.meeting_id else ""

    md = _render_ata_markdown(meeting, final, transcript)
    filename = f"ata_reuniao_{meeting_id}.md"
    return Response(
        content=md,
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.post("/api/meeting/{meeting_id}/export/notion")
async def export_meeting_notion(meeting_id: int) -> Response:
    """Publica a ata da reunião como página no Notion (integração opcional)."""
    settings = app.state.settings
    if not settings.notion_api_key or not settings.notion_parent_page_id:
        return JSONResponse(
            {
                "ok": False,
                "message": "Notion não configurado. Defina NOTION_API_KEY e "
                "NOTION_PARENT_PAGE_ID no .env (extra: pip install -e \".[integrations]\").",
            },
            status_code=400,
        )
    mem: MemoryStore = app.state.memory
    engine: MeetingEngine = app.state.engine
    meeting = mem.get_meeting(meeting_id)
    if not meeting:
        return JSONResponse({"ok": False, "message": "Reunião não encontrada."}, status_code=404)

    finals = mem.notes_for_meeting(meeting_id, ["final"], limit=1)
    final = finals[0]["payload"] if finals else None
    transcript = engine._transcript_text() if meeting_id == engine.meeting_id else ""
    md = _render_ata_markdown(meeting, final, transcript)
    title = meeting.get("title") or f"Ata — Reunião #{meeting_id}"

    try:
        from .integrations.notion_export import publish_ata

        url = await asyncio.get_running_loop().run_in_executor(
            None,
            publish_ata,
            title,
            md,
            settings.notion_api_key,
            settings.notion_parent_page_id,
        )
    except Exception as exc:
        logger.exception("Falha ao publicar a ata no Notion")
        return JSONResponse(
            {"ok": False, "message": f"Falha ao publicar no Notion: {exc}"},
            status_code=502,
        )
    return JSONResponse({"ok": True, "url": url})


@app.get("/api/dashboard")
async def dashboard() -> dict[str, Any]:
    """Visão executiva agregando o histórico de reuniões da memória."""
    mem: MemoryStore = app.state.memory
    meetings = mem.list_meetings(limit=20)

    # Scores (de notas "score" e "final").
    score_notes = mem.aggregate_notes(["score", "final"], limit=200)
    scores: list[int] = []
    for n in score_notes:
        p = n["payload"]
        nota = p.get("nota_geral")
        if nota is None and isinstance(p.get("score"), dict):
            nota = p["score"].get("nota_geral")
        if isinstance(nota, (int, float)):
            scores.append(int(nota))
    avg_score = round(sum(scores) / len(scores)) if scores else None

    # Tendência de sentimento.
    sent_notes = mem.aggregate_notes(["sentiment"], limit=50)
    sentiment_trend = [
        {"score": n["payload"].get("score"), "clima": n["payload"].get("clima"),
         "ts": n["created_at"]}
        for n in sent_notes
        if isinstance(n["payload"].get("score"), (int, float))
    ]

    # Decisões e temas recorrentes (de resumos e atas).
    sum_notes = mem.aggregate_notes(["summary", "final"], limit=200)
    decisions: list[str] = []
    theme_counts: dict[str, int] = {}
    for n in sum_notes:
        p = n["payload"]
        for d in p.get("decisoes", []) or []:
            if isinstance(d, str):
                decisions.append(d)
        for t in p.get("temas", []) or []:
            if isinstance(t, str):
                theme_counts[t.lower()] = theme_counts.get(t.lower(), 0) + 1
    themes = sorted(theme_counts.items(), key=lambda kv: kv[1], reverse=True)[:10]

    return {
        "meetings": meetings,
        "avg_score": avg_score,
        "scores": scores[:30],
        "sentiment_trend": sentiment_trend,
        "decisions": decisions[:20],
        "recurring_themes": [{"tema": t, "count": c} for t, c in themes],
        "llm": app.state.engine.usage_metrics(),
    }


# --- base de conhecimento ---------------------------------------------------
class KbAdd(BaseModel):
    text: str
    title: str | None = None


@app.get("/api/kb")
async def kb_list() -> dict[str, Any]:
    return {"documents": app.state.memory.list_documents(limit=100)}


@app.post("/api/kb")
async def kb_add(body: KbAdd) -> dict[str, Any]:
    from .memory.ingest import chunk

    chunks = chunk(body.text)
    added = app.state.memory.add_documents(chunks, source="manual", title=body.title)
    return {"added": added}


@app.delete("/api/kb/{doc_id}")
async def kb_delete(doc_id: int) -> dict[str, Any]:
    return {"ok": app.state.memory.delete_document(doc_id)}


# --- ciclo de vida da reunião ----------------------------------------------
class MeetingStart(BaseModel):
    title: str | None = None


@app.post("/api/meeting/start")
async def meeting_start(body: MeetingStart) -> dict[str, Any]:
    engine: MeetingEngine = app.state.engine
    engine.meeting_id = app.state.memory.start_meeting(body.title)
    engine.reset_for_new_meeting()
    await manager.broadcast({"type": "transcript_history", "segments": []})
    await manager.broadcast({"type": "action_items", "data": {"acoes": []}})
    logger.info("Nova reunião iniciada: #%s", engine.meeting_id)
    return {"meeting_id": engine.meeting_id}


@app.post("/api/meeting/end")
async def meeting_end() -> dict[str, Any]:
    await app.state.engine.make_final_summary()
    return {"ok": True, "meeting_id": app.state.engine.meeting_id}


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
    elif cmd == "request_sentiment":
        await engine.analyze_sentiment()
    elif cmd == "request_score":
        await engine.make_score()
    elif cmd == "request_coaching":
        await engine.make_coaching()
    elif cmd == "request_action_items":
        await engine.make_action_items()
    elif cmd == "chat":
        await engine.chat_stream(msg.get("text", ""))
    elif cmd == "agent_turn":
        await engine.agent_turn()
    elif cmd == "propose_speech":
        await engine.propose_speech(msg.get("kind", "comentar"))
    elif cmd == "authorize_speech":
        await engine.authorize_speech(msg.get("text"))
    elif cmd == "cancel_speech":
        await engine.cancel_speech()
    elif cmd == "start_capture":
        await start_capture(engine, msg.get("meeting_url"))
    elif cmd == "stop_capture":
        await stop_capture()
    elif cmd == "join_meeting":
        await start_capture(engine, msg.get("url") or msg.get("meeting_url"))
    elif cmd == "leave_meeting":
        await stop_capture()
    elif cmd == "save_note":
        app.state.memory.save_note(
            engine.meeting_id, msg.get("kind", "insight"), msg.get("payload", {})
        )
        await manager.broadcast({"type": "saved", "kind": msg.get("kind", "insight")})


def _capture_error_hint(exc: Exception) -> str:
    """Mensagem de erro de captura mais útil (lib ausente vs device inválido)."""
    msg = str(exc)
    if isinstance(exc, ModuleNotFoundError) or "soundcard" in msg or "sounddevice" in msg:
        return (
            "Captura indisponível: dependências de áudio ausentes. Instale o extra "
            "na máquina da reunião: pip install -e \".[audio]\"."
        )
    if "device" in msg.lower():
        return f"Dispositivo de áudio inválido: {exc}. Reveja a seleção na tela de configuração."
    return f"Captura de áudio indisponível: {exc}"


async def start_capture(engine: MeetingEngine, meeting_url: str | None = None) -> None:
    """Inicia o conector de reunião configurado (loopback ou bot do Teams)."""
    if app.state.capture is not None:
        return
    from .meeting import build_connector

    try:
        connector = build_connector(app.state.settings, engine)
        status = await connector.start(meeting_url)
    except Exception as exc:  # hardware/lib/credenciais ausentes
        app.state.capture = None
        await manager.broadcast({"type": "capture", "active": False})
        await manager.broadcast({"type": "error", "message": _capture_error_hint(exc)})
        return
    app.state.capture = connector
    await manager.broadcast({"type": "capture", "active": bool(status.get("active"))})
    await manager.broadcast({"type": "connector_status", "data": status})


async def stop_capture() -> None:
    connector = app.state.capture
    if connector is not None:
        try:
            status = await connector.stop()
        except Exception as exc:  # noqa: BLE001
            logger.warning("Falha ao parar o conector: %s", exc)
            status = {"connector": getattr(connector, "name", "?"), "active": False}
        app.state.capture = None
        await manager.broadcast({"type": "connector_status", "data": status})
    await manager.broadcast({"type": "capture", "active": False})


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket) -> None:
    settings = app.state.settings
    # Auth opcional do WS via query param ?key= (espelha o X-API-Key do REST).
    if settings.api_key and ws.query_params.get("key") != settings.api_key:
        await ws.close(code=1008)
        return
    await manager.connect(ws)
    bucket = TokenBucket(settings.rate_limit_per_min)
    engine: MeetingEngine = app.state.engine
    # Estado inicial para o painel recém-conectado (inclui a transcrição já
    # acumulada, para que reconexões e novos painéis fiquem sincronizados).
    await ws.send_json({"type": "mode", "mode": engine.mode.value})
    await ws.send_json({"type": "state", "state": engine.state.value})
    await ws.send_json(
        {
            "type": "transcript_history",
            "segments": [
                {"speaker": s.speaker, "text": s.text, "ts": s.ts}
                for s in engine.transcript[-300:]
            ],
        }
    )
    try:
        while True:
            msg = await ws.receive_json()
            if not bucket.allow():
                await ws.send_json(
                    {"type": "error", "message": "Muitos comandos — tente em instantes.",
                     **({"id": msg["id"]} if msg.get("id") is not None else {})}
                )
                continue
            try:
                await handle_command(engine, msg)
            except Exception as exc:
                logger.exception("Falha ao executar comando %r", msg.get("command"))
                # Erro vai SÓ para o painel que originou o comando (com correlação).
                err: dict[str, Any] = {
                    "type": "error",
                    "message": f"Falha ao executar comando: {exc}",
                }
                if msg.get("id") is not None:
                    err["id"] = msg["id"]
                await ws.send_json(err)
                await engine.set_state(AIState.LISTENING)
    except WebSocketDisconnect:
        manager.disconnect(ws)
    except Exception:
        logger.exception("Conexão WebSocket encerrada com erro")
        manager.disconnect(ws)


# --- App local de um comando: serve o painel React buildado ----------------
# Quando `frontend/dist` existe, o backend serve a UI em `/` (mesma origem de
# `/api` e `/ws`) — basta um processo/porta. Em dev, use o Vite (npm run dev).
def _find_ui_dir() -> Path | None:
    """Localiza o `frontend/dist`: bundle PyInstaller, env var ou layout do repo."""
    candidates: list[Path] = []
    if getattr(sys, "frozen", False):  # binário PyInstaller
        candidates.append(Path(getattr(sys, "_MEIPASS", ".")) / "frontend" / "dist")
    env = os.environ.get("MEETING_AGENT_UI_DIR")
    if env:
        candidates.append(Path(env))
    candidates.append(BACKEND_DIR.parent / "frontend" / "dist")
    return next((c for c in candidates if c.is_dir()), None)


_FRONTEND_DIST = _find_ui_dir()
if _FRONTEND_DIST is not None:
    from fastapi.staticfiles import StaticFiles

    app.mount("/", StaticFiles(directory=str(_FRONTEND_DIST), html=True), name="ui")
    logger.info("Servindo o painel estático de %s", _FRONTEND_DIST)
