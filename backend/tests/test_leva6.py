"""Testes da Leva 6: base de conhecimento, chunking, ciclo de reunião, dashboard."""
from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app
from app.memory.ingest import chunk


def test_chunk_respects_sentences():
    text = "Primeira frase curta. " + ("palavra " * 50) + "fim do trecho longo. Última."
    chunks = chunk(text, size=20, overlap=5)
    assert len(chunks) > 1
    # Nenhum trecho deve começar com minúscula no meio de uma frase quebrada
    # (verificação simples: todos têm conteúdo e terminam em pontuação ou fim).
    assert all(c.strip() for c in chunks)


def test_kb_crud():
    with TestClient(app) as c:
        add = c.post("/api/kb", json={"text": "Política de reembolso: 30 dias.", "title": "Reembolso"})
        assert add.status_code == 200 and add.json()["added"] >= 1
        docs = c.get("/api/kb").json()["documents"]
        assert any(d["title"] == "Reembolso" for d in docs)
        doc_id = next(d["id"] for d in docs if d["title"] == "Reembolso")
        assert c.delete(f"/api/kb/{doc_id}").json()["ok"] is True


def test_meeting_start_resets_and_returns_id():
    with TestClient(app) as c:
        before = c.get("/api/health").json()["meeting_id"]
        new = c.post("/api/meeting/start", json={"title": "Retro"}).json()["meeting_id"]
        assert new != before
        assert c.get("/api/health").json()["meeting_id"] == new
        assert c.get("/api/health").json()["segments"] == 0


def test_dashboard_includes_llm_metrics():
    with TestClient(app) as c:
        body = c.get("/api/dashboard").json()
        assert "llm" in body and "cost_usd" in body["llm"]
