"""Testes da Leva 1: busca híbrida, persistência de transcrição,
gatilhos de intervenção configuráveis e exportação para o Notion."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.config import Persona, Settings
from app.integrations.notion_export import markdown_to_blocks
from app.llm.base import LLMResponse
from app.main import app
from app.memory.store import MemoryStore


# --- memória: busca híbrida + persistência de segmentos ---------------------
def test_search_merges_and_dedups(tmp_path):
    mem = MemoryStore(str(tmp_path))
    mem.add_documents(
        ["O lançamento do produto é em julho.", "O lançamento do produto é em julho."],
        source="kb",
    )
    hits = mem.search("quando é o lançamento do produto?", k=4)
    assert any("julho" in h for h in hits)
    assert len(hits) == len(set(hits))  # sem duplicatas


def test_segment_persistence_and_load(tmp_path):
    mem = MemoryStore(str(tmp_path))
    mid = mem.start_meeting()
    mem.add_segment(mid, "Você", "Olá", 1.0)
    mem.add_segment(mid, "Participantes", "Oi", 2.0)
    segs = mem.segments_for_meeting(mid)
    assert [s["text"] for s in segs] == ["Olá", "Oi"]
    assert mem.latest_meeting()["id"] == mid


async def test_engine_persists_and_reloads_transcript(tmp_path, monkeypatch):
    from app.agent import engine as engine_mod

    class FakeLLM:
        async def complete(self, system, messages, tools=None):
            return LLMResponse(text="ok")

        async def generate_json(self, system, prompt):
            return {}

    monkeypatch.setattr(engine_mod, "build_provider", lambda p, s: FakeLLM())
    mem = MemoryStore(str(tmp_path))

    async def emit(ev):
        return None

    eng = engine_mod.MeetingEngine(Persona(name="A"), Settings(_env_file=None), emit=emit, memory=mem)  # type: ignore[call-arg]
    eng.meeting_id = mem.start_meeting()
    await eng.add_segment("Você", "primeira fala")
    # Um novo motor recarrega a transcrição persistida.
    eng2 = engine_mod.MeetingEngine(Persona(name="A"), Settings(_env_file=None), emit=emit, memory=mem)  # type: ignore[call-arg]
    eng2.load_transcript(mem.segments_for_meeting(eng.meeting_id))
    assert eng2.has_content()
    assert "primeira fala" in eng2._transcript_text()


# --- gatilhos de intervenção configuráveis ----------------------------------
def _engine_with_triggers(monkeypatch, triggers, json_reply):
    from app.agent import engine as engine_mod

    class FakeLLM:
        async def complete(self, system, messages, tools=None):
            return LLMResponse(text="ok")

        async def generate_json(self, system, prompt):
            return json_reply

    monkeypatch.setattr(engine_mod, "build_provider", lambda p, s: FakeLLM())
    persona = Persona(name="Athena")
    persona.behavior.intervention_triggers = triggers
    events: list[dict] = []

    async def emit(ev):
        events.append(ev)

    eng = engine_mod.MeetingEngine(persona, Settings(_env_file=None), emit=emit)  # type: ignore[call-arg]
    return eng, events


async def test_intervention_fires_on_configured_trigger(monkeypatch):
    eng, events = _engine_with_triggers(
        monkeypatch, ["oportunidades"], {"oportunidades": ["parceria com X"]}
    )
    await eng.add_segment("Participantes", "Poderíamos fechar com a empresa X.")
    await eng.check_intervention()
    assert any(e["type"] == "intervention" for e in events)


async def test_intervention_silent_when_trigger_not_configured(monkeypatch):
    # Só "riscos" está ligado, mas a análise só trouxe oportunidades -> não intervém.
    eng, events = _engine_with_triggers(
        monkeypatch, ["riscos"], {"oportunidades": ["parceria com X"]}
    )
    await eng.add_segment("Participantes", "Poderíamos fechar com a empresa X.")
    await eng.check_intervention()
    assert not any(e["type"] == "intervention" for e in events)


# --- integração Notion ------------------------------------------------------
def test_markdown_to_blocks():
    md = "# Título\n\n## Seção\n\n- item 1\n- item 2\n\ntexto normal\n\n```\ncódigo\n```"
    blocks = markdown_to_blocks(md)
    kinds = [b["type"] for b in blocks]
    assert "heading_1" in kinds
    assert "heading_2" in kinds
    assert kinds.count("bulleted_list_item") == 2
    assert "paragraph" in kinds
    assert "code" in kinds


def test_notion_export_not_configured():
    with TestClient(app) as c:
        mid = c.get("/api/health").json()["meeting_id"]
        r = c.post(f"/api/meeting/{mid}/export/notion")
        assert r.status_code == 400
        assert r.json()["ok"] is False
