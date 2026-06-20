"""Testes da análise avançada (sentimento, score, coaching) e do dashboard."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.config import Persona, Settings
from app.llm.base import LLMResponse
from app.memory.store import MemoryStore


@pytest.fixture
def engine(monkeypatch, tmp_path):
    from app.agent import engine as engine_mod

    class FakeLLM:
        async def complete(self, system, messages, tools=None):
            return LLMResponse(text="ok")

        async def generate_json(self, system, prompt):
            # Resposta cobrindo os três formatos esperados.
            return {
                "clima": "positivo",
                "score": 0.8,
                "resumo": "clima colaborativo",
                "nota_geral": 78,
                "dimensoes": {"clareza": 80, "decisoes": 70, "foco": 75,
                              "participacao": 85, "proximos_passos": 60},
                "justificativa": "boa reunião",
                "melhorias": ["definir responsáveis"],
                "apresentacao": {"ritmo": "bom", "clareza": "ok",
                                 "pontos_fortes": ["objetivo"], "a_melhorar": ["resumir"]},
                "participantes": [{"nome": "Você", "observacao": "engajado"}],
            }

    monkeypatch.setattr(engine_mod, "build_provider", lambda p, s: FakeLLM())
    persona = Persona(name="Athena")
    settings = Settings(_env_file=None)  # type: ignore[call-arg]
    events: list[dict] = []

    async def emit(ev):
        events.append(ev)

    eng = engine_mod.MeetingEngine(
        persona, settings, emit=emit, memory=MemoryStore(str(tmp_path))
    )
    return eng, events


async def test_sentiment_emits_and_persists(engine):
    eng, events = engine
    await eng.add_segment("Participantes", "Ótimo trabalho, vamos seguir.")
    data = await eng.analyze_sentiment()
    assert data["clima"] == "positivo"
    assert any(e["type"] == "sentiment" for e in events)
    assert eng.memory.recent_notes("sentiment")


async def test_score_emits(engine):
    eng, events = engine
    await eng.add_segment("Você", "Decidimos lançar em julho.")
    data = await eng.make_score()
    assert data["nota_geral"] == 78
    assert any(e["type"] == "score" for e in events)


async def test_coaching_emits(engine):
    eng, events = engine
    await eng.add_segment("Você", "Hoje vou apresentar o roadmap.")
    await eng.make_coaching()
    assert any(e["type"] == "coaching" for e in events)


def test_memory_aggregations(tmp_path):
    mem = MemoryStore(str(tmp_path))
    mid = mem.start_meeting("reunião")
    mem.save_note(mid, "score", {"nota_geral": 80})
    mem.save_note(mid, "summary", {"temas": ["produto", "produto"], "decisoes": ["lançar"]})
    assert mem.list_meetings()
    notes = mem.aggregate_notes(["score", "summary"])
    assert len(notes) == 2


def test_dashboard_endpoint():
    # Sobe o app real (sem API key) e consulta o dashboard.
    from app.main import app

    with TestClient(app) as c:
        r = c.get("/api/dashboard")
        assert r.status_code == 200
        body = r.json()
        for key in ("meetings", "avg_score", "decisions", "recurring_themes"):
            assert key in body
