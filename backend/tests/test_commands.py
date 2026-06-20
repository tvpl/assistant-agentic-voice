"""Testes de dispatch de comandos e do estado de captura via TestClient."""
from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app


def test_set_mode_and_save_note_and_capture():
    with TestClient(app) as c:
        with c.websocket_connect("/ws") as ws:
            ws.receive_json()  # mode inicial
            ws.receive_json()  # state inicial

            # set_mode reflete no broadcast
            ws.send_json({"command": "set_mode", "mode": "participant"})
            assert ws.receive_json() == {"type": "mode", "mode": "participant"}

            # save_note emite confirmação
            ws.send_json(
                {"command": "save_note", "kind": "insight", "payload": {"x": 1}}
            )
            assert ws.receive_json() == {"type": "saved", "kind": "insight"}

            # start_capture sem hardware -> capture(active=false) + error
            ws.send_json({"command": "start_capture"})
            types = {ws.receive_json()["type"] for _ in range(2)}
            assert "capture" in types
            assert "error" in types


def test_unknown_command_is_ignored():
    with TestClient(app) as c:
        with c.websocket_connect("/ws") as ws:
            ws.receive_json()
            ws.receive_json()
            ws.send_json({"command": "nao_existe"})
            # Não deve derrubar a conexão: um comando válido ainda responde.
            ws.send_json({"command": "set_mode", "mode": "silent"})
            assert ws.receive_json() == {"type": "mode", "mode": "silent"}


def test_health_includes_capture_fields():
    with TestClient(app) as c:
        body = c.get("/api/health").json()
        for key in ("capturing", "segments", "meeting_id"):
            assert key in body
        assert body["capturing"] is False
