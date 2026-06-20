"""Testes da Leva 4: validação de schema, action items (dedup) e citações."""
from __future__ import annotations

import pytest

from app.agent import schemas
from app.config import Persona, Settings
from app.llm.base import LLMResponse


def test_coerce_fills_defaults():
    out = schemas.coerce(schemas.SummaryOut, {"resumo": "ok"})
    assert out["resumo"] == "ok"
    assert out["temas"] == [] and out["proximos_passos"] == []


def test_coerce_keeps_raw():
    raw = {"_raw": "não era json"}
    assert schemas.coerce(schemas.SummaryOut, raw) == raw


def test_coerce_action_items_normalizes():
    out = schemas.coerce(schemas.ActionItemsOut, {"acoes": [{"acao": "enviar"}]})
    assert out["acoes"][0]["responsavel"] is None


@pytest.fixture
def engine(monkeypatch):
    from app.agent import engine as engine_mod

    class FakeLLM:
        async def complete(self, system, messages, tools=None):
            return LLMResponse(text="ok")

        async def generate_json(self, system, prompt):
            if '"acoes"' in prompt:
                return {"acoes": [{"acao": "enviar proposta", "responsavel": "Ana"}]}
            if '"riscos"' in prompt:
                return {"riscos": [{"item": "prazo apertado", "severidade": "alta"}]}
            return {}

    monkeypatch.setattr(engine_mod, "build_provider", lambda p, s: FakeLLM())
    events: list[dict] = []

    async def emit(ev):
        events.append(ev)

    eng = engine_mod.MeetingEngine(Persona(name="A"), Settings(_env_file=None), emit=emit)  # type: ignore[call-arg]
    return eng, events


async def test_action_items_dedup(engine):
    eng, events = engine
    await eng.add_segment("Você", "Ana vai enviar a proposta.")
    await eng.make_action_items()
    await eng.make_action_items()  # mesma ação -> não duplica
    assert len(eng.action_items) == 1
    emitted = [e for e in events if e["type"] == "action_items"]
    assert len(emitted) == 1  # só emite quando há item novo


async def test_risk_citation_maps_to_segment(engine):
    eng, events = engine
    await eng.add_segment("Participantes", "Acho o prazo apertado demais.")
    target_ts = eng.transcript[-1].ts
    await eng.make_risks()
    insights = [e for e in events if e["type"] == "insights"][0]
    assert insights["data"]["riscos"][0]["ts"] == target_ts
