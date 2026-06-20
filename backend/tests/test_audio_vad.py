"""Testes do VAD (fallback de energia funciona sem webrtcvad) e do callback
de transcrição parcial/final do motor."""
from __future__ import annotations

import numpy as np
import pytest

from app.audio.vad import VAD
from app.config import Persona, Settings
from app.llm.base import LLMResponse


def test_vad_detects_loud_and_ignores_silence():
    vad = VAD(sample_rate=16000)
    silence = np.zeros(16000, dtype=np.float32)
    loud = (np.random.RandomState(0).randn(16000) * 0.3).astype(np.float32)
    assert vad.is_speech(silence) is False
    assert vad.is_speech(loud) is True
    assert vad.backend in {"webrtcvad", "rms"}


def test_vad_empty_block():
    assert VAD().is_speech(np.array([], dtype=np.float32)) is False


@pytest.fixture
def engine(monkeypatch):
    from app.agent import engine as engine_mod

    class FakeLLM:
        async def complete(self, system, messages, tools=None):
            return LLMResponse(text="ok")

        async def generate_json(self, system, prompt):
            return {}

    monkeypatch.setattr(engine_mod, "build_provider", lambda p, s: FakeLLM())
    events: list[dict] = []

    async def emit(ev):
        events.append(ev)

    eng = engine_mod.MeetingEngine(Persona(name="A"), Settings(_env_file=None), emit=emit)  # type: ignore[call-arg]
    return eng, events


async def test_partial_emits_event_without_persisting(engine):
    eng, events = engine
    await eng.on_transcription("Você", "olá pess", is_final=False)
    assert any(e["type"] == "transcript_partial" for e in events)
    assert eng.transcript == []  # parcial não entra na transcrição


async def test_final_appends_segment(engine):
    eng, events = engine
    await eng.on_transcription("Você", "olá pessoal", is_final=True)
    assert any(e["type"] == "transcript" for e in events)
    assert eng.has_content()
