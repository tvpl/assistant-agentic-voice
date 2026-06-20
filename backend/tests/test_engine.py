"""Testes do motor da reunião com provedor fake e emit capturado."""
from __future__ import annotations

import pytest

from app.config import Persona, Settings
from app.llm.base import LLMResponse, Message


@pytest.fixture
def captured():
    events: list[dict] = []

    async def emit(ev):
        events.append(ev)

    return events, emit


@pytest.fixture
def engine(monkeypatch, captured):
    # Evita instanciar provedor real: troca build_provider por um fake.
    from app.agent import engine as engine_mod

    class FakeLLM:
        def __init__(self):
            self.system = None

        async def complete(self, system, messages, tools=None):
            return LLMResponse(text="resposta da IA")

        async def generate_json(self, system, prompt):
            return {"resumo": "trecho resumido", "temas": ["tópico"]}

    monkeypatch.setattr(engine_mod, "build_provider", lambda p, s: FakeLLM())
    persona = Persona(name="Athena")
    settings = Settings(_env_file=None)  # type: ignore[call-arg]
    _, emit = captured
    return engine_mod.MeetingEngine(persona, settings, emit=emit)


async def test_add_segment_emits_transcript(engine, captured):
    events, _ = captured
    await engine.add_segment("Você", "Olá pessoal")
    assert any(e["type"] == "transcript" and e["text"] == "Olá pessoal" for e in events)
    assert engine.has_content()


async def test_empty_segment_ignored(engine, captured):
    events, _ = captured
    await engine.add_segment("Você", "   ")
    assert not any(e["type"] == "transcript" for e in events)


async def test_summary_uses_llm(engine, captured):
    events, _ = captured
    await engine.add_segment("Participantes", "Vamos lançar em julho.")
    await engine.make_summary()
    summary = [e for e in events if e["type"] == "summary"]
    assert summary and summary[0]["data"]["resumo"] == "trecho resumido"


async def test_chat_returns_text(engine):
    out = await engine.chat("o que acha?")
    assert out == "resposta da IA"
