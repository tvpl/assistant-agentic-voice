"""Testes da Leva 5: streaming de chat e loop de tool-calling."""
from __future__ import annotations

from typing import AsyncIterator

import pytest

from app.config import Persona, Settings
from app.llm.base import LLMResponse, ToolCall


@pytest.fixture
def engine(monkeypatch):
    from app.agent import engine as engine_mod

    class FakeLLM:
        def __init__(self):
            self.tool_calls: list[ToolCall] = []

        async def complete(self, system, messages, tools=None):
            return LLMResponse(text="ok", tool_calls=self.tool_calls)

        async def stream(self, system, messages) -> AsyncIterator[str]:
            for piece in ["Olá", ", ", "tudo bem?"]:
                yield piece

        async def generate_json(self, system, prompt):
            if '"riscos"' in prompt:
                return {"riscos": [{"item": "prazo", "severidade": "alta"}]}
            return {"resumo": "ok"}

    fake = FakeLLM()
    monkeypatch.setattr(engine_mod, "build_provider", lambda p, s: fake)
    events: list[dict] = []

    async def emit(ev):
        events.append(ev)

    eng = engine_mod.MeetingEngine(Persona(name="A"), Settings(_env_file=None), emit=emit)  # type: ignore[call-arg]
    return eng, events, fake


async def test_chat_stream_emits_deltas_and_done(engine):
    eng, events, _ = engine
    out = await eng.chat_stream("oi")
    deltas = [e for e in events if e["type"] == "chat_delta"]
    done = [e for e in events if e["type"] == "chat_done"]
    assert len(deltas) == 3
    assert out == "Olá, tudo bem?"
    assert done and done[0]["text"] == "Olá, tudo bem?"


async def test_agent_turn_runs_requested_tool(engine):
    eng, events, fake = engine
    await eng.add_segment("Participantes", "O prazo está muito apertado.")
    fake.tool_calls = [ToolCall(id="1", name="identify_risks", arguments={})]
    await eng.agent_turn()
    assert any(e["type"] == "insights" for e in events)


async def test_agent_turn_falls_back_to_summary(engine):
    eng, events, fake = engine
    await eng.add_segment("Participantes", "Discussão geral.")
    fake.tool_calls = []  # modelo não pediu ferramenta -> resumo por padrão
    await eng.agent_turn()
    assert any(e["type"] == "summary" for e in events)
