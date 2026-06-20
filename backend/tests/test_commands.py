"""Testes de dispatch de comandos e do estado de captura via TestClient."""
from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app


def test_set_mode_and_save_note_and_capture():
    with TestClient(app) as c:
        with c.websocket_connect("/ws") as ws:
            ws.receive_json()  # mode inicial
            ws.receive_json()  # state inicial
            ws.receive_json()  # transcript_history inicial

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
            ws.receive_json()  # transcript_history inicial
            ws.send_json({"command": "nao_existe"})
            # Não deve derrubar a conexão: um comando válido ainda responde.
            ws.send_json({"command": "set_mode", "mode": "silent"})
            assert ws.receive_json() == {"type": "mode", "mode": "silent"}


def test_health_includes_capture_fields():
    with TestClient(app) as c:
        body = c.get("/api/health").json()
        for key in ("capturing", "segments", "meeting_id", "usage"):
            assert key in body
        assert body["capturing"] is False


def test_metrics_endpoint():
    with TestClient(app) as c:
        body = c.get("/api/metrics").json()
        assert "llm" in body
        assert body["llm"]["calls"] == 0  # nenhum LLM chamado ainda


def test_command_error_goes_to_origin_with_id():
    with TestClient(app) as c:
        with c.websocket_connect("/ws") as ws:
            ws.receive_json()  # mode inicial
            ws.receive_json()  # state inicial
            ws.receive_json()  # transcript_history inicial
            # Modo inválido -> ValueError no handler -> erro direcionado com id.
            ws.send_json({"command": "set_mode", "mode": "xyz", "id": "req-1"})
            msgs = [ws.receive_json() for _ in range(2)]  # error + state(LISTENING)
            errs = [m for m in msgs if m["type"] == "error"]
            assert errs and errs[0].get("id") == "req-1"


def test_export_meeting_markdown():
    with TestClient(app) as c:
        mid = c.get("/api/health").json()["meeting_id"]
        app.state.memory.save_note(
            mid,
            "final",
            {"resumo_executivo": "Reunião produtiva.", "decisoes": ["Lançar em julho"]},
        )
        r = c.get(f"/api/meeting/{mid}/export")
        assert r.status_code == 200
        assert "Reunião produtiva." in r.text
        assert "Lançar em julho" in r.text
        assert "attachment" in r.headers.get("content-disposition", "")
        # Reunião inexistente -> 404.
        assert c.get("/api/meeting/999999/export").status_code == 404
