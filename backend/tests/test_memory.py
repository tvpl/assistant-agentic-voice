"""Testes da memória (SQLite + fallback de busca) e da auto-intervenção."""
from __future__ import annotations

import pytest

from app.config import Persona, Settings
from app.llm.base import LLMResponse
from app.memory.ingest import chunk
from app.memory.store import MemoryStore


def test_save_and_recent_notes(tmp_path):
    mem = MemoryStore(str(tmp_path))
    mid = mem.start_meeting("reunião teste")
    mem.save_note(mid, "summary", {"resumo": "lançamento em julho"})
    notes = mem.recent_notes("summary")
    assert notes and notes[0]["payload"]["resumo"] == "lançamento em julho"


def test_documents_keyword_fallback(tmp_path):
    mem = MemoryStore(str(tmp_path))
    n = mem.add_documents(
        ["O cronograma do produto prevê lançamento em julho.", "Texto irrelevante."],
        source="kb",
    )
    assert n == 2
    # Sem extras vetoriais instalados, cai no fallback por palavra-chave.
    hits = mem.search("quando é o lançamento do produto?")
    assert any("julho" in h for h in hits)


def test_chunk_splits_long_text():
    text = " ".join(str(i) for i in range(2000))
    chunks = chunk(text, size=300, overlap=50)
    assert len(chunks) > 1
    assert all(c.strip() for c in chunks)


@pytest.fixture
def engine_auto(monkeypatch, tmp_path):
    from app.agent import engine as engine_mod

    class FakeLLM:
        async def complete(self, system, messages, tools=None):
            return LLMResponse(text="ok")

        async def generate_json(self, system, prompt):
            return {
                "riscos": [{"item": "prazo irreal", "severidade": "alta"}],
                "contradicoes": ["A diz X, B diz não-X"],
                "oportunidades": [],
                "informacoes_faltantes": [],
            }

    monkeypatch.setattr(engine_mod, "build_provider", lambda p, s: FakeLLM())
    persona = Persona(name="Athena")
    persona.behavior.default_mode = "auto"
    settings = Settings(_env_file=None)  # type: ignore[call-arg]
    events: list[dict] = []

    async def emit(ev):
        events.append(ev)

    eng = engine_mod.MeetingEngine(
        persona, settings, emit=emit, memory=MemoryStore(str(tmp_path))
    )
    return eng, events


async def test_check_intervention_emits(engine_auto):
    eng, events = engine_auto
    await eng.add_segment("Participantes", "Vamos entregar tudo amanhã sem testes.")
    await eng.check_intervention()
    assert any(e["type"] == "intervention" for e in events)


async def test_retrieve_context_uses_memory(engine_auto):
    eng, _ = engine_auto
    eng.memory.add_documents(["A política de reembolso é de 30 dias."], source="kb")
    ctx = eng.retrieve_context("qual o prazo de reembolso?")
    assert "30 dias" in ctx
