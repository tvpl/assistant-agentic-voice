"""Testes do conector de reunião (seleção, degradação do Teams) e dispositivos."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.meeting import build_connector
from app.meeting.loopback import LoopbackConnector
from app.meeting.teams_bot import TeamsBotConnector


class DummyEngine:
    _capture = None

    async def set_state(self, _state):  # noqa: D401
        pass

    async def on_transcription(self, *a, **k):
        pass


def test_build_connector_selects_loopback():
    s = Settings(_env_file=None)  # type: ignore[call-arg]
    assert isinstance(build_connector(s, DummyEngine()), LoopbackConnector)


def test_build_connector_selects_teams():
    s = Settings(_env_file=None, meeting_connector="teams_bot")  # type: ignore[call-arg]
    assert isinstance(build_connector(s, DummyEngine()), TeamsBotConnector)


def test_build_connector_unknown_raises():
    s = Settings(_env_file=None, meeting_connector="zzz")  # type: ignore[call-arg]
    with pytest.raises(ValueError, match="desconhecido"):
        build_connector(s, DummyEngine())


async def test_teams_degrades_without_credentials():
    s = Settings(_env_file=None, meeting_connector="teams_bot")  # type: ignore[call-arg]
    status = await TeamsBotConnector(s, DummyEngine()).start()
    assert status["active"] is False
    assert status["configured"] is False
    assert "teams_tenant_id" in status["detail"]


async def test_teams_requires_meeting_url():
    s = Settings(  # type: ignore[call-arg]
        _env_file=None,
        meeting_connector="teams_bot",
        teams_tenant_id="t",
        teams_client_id="c",
        teams_client_secret="x",
    )
    status = await TeamsBotConnector(s, DummyEngine()).start()
    assert status["active"] is False
    assert "URL" in status["detail"]


def test_list_devices_shape():
    from app.audio.devices import list_devices

    d = list_devices()
    assert set(d) == {"inputs", "loopbacks", "outputs"}


# --- integração via WebSocket / REST ----------------------------------------
@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("EPHEMERAL", "true")
    from app.main import app

    with TestClient(app) as c:
        yield c


def test_teams_connector_degrades_via_ws(monkeypatch):
    monkeypatch.setenv("EPHEMERAL", "true")
    monkeypatch.setenv("MEETING_CONNECTOR", "teams_bot")
    from app.main import app

    with TestClient(app) as c:
        with c.websocket_connect("/ws") as ws:
            ws.receive_json()  # mode
            ws.receive_json()  # state
            ws.receive_json()  # transcript_history
            ws.send_json({"command": "start_capture"})
            msgs = [ws.receive_json() for _ in range(2)]
            types = {m["type"] for m in msgs}
            assert "capture" in types and "connector_status" in types


def test_audio_devices_endpoints(client):
    assert client.get("/api/audio/devices").status_code == 200
    body = client.post("/api/audio/test-output").json()
    assert "ok" in body  # dry-run em headless: ok=False sem hardware


def test_transcript_ingest_feeds_pipeline(client):
    """O hook de mídia externa (Teams app-hosted) injeta no mesmo pipeline."""
    before = client.get("/api/health").json()["segments"]
    r = client.post(
        "/api/transcript/ingest",
        json={"speaker": "Participantes", "text": "olá do serviço de mídia", "is_final": True},
    )
    assert r.status_code == 200 and r.json()["ok"] is True
    after = client.get("/api/health").json()["segments"]
    assert after == before + 1
