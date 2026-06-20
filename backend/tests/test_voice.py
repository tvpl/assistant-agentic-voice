"""Testes do fluxo de voz (propor → autorizar → falar) com dry-run de TTS."""
from __future__ import annotations

import glob

import pytest

from app.config import Persona, Settings
from app.llm.base import LLMResponse


@pytest.fixture
def engine(monkeypatch, tmp_path):
    from app.agent import engine as engine_mod

    class FakeLLM:
        async def complete(self, system, messages, tools=None):
            return LLMResponse(text="Acho que devemos validar o prazo com o time.")

        async def generate_json(self, system, prompt):
            return {}

    monkeypatch.setattr(engine_mod, "build_provider", lambda p, s: FakeLLM())
    persona = Persona(name="Athena")
    settings = Settings(_env_file=None, data_dir=str(tmp_path))  # type: ignore[call-arg]
    events: list[dict] = []

    async def emit(ev):
        events.append(ev)

    return engine_mod.MeetingEngine(persona, settings, emit=emit), events, str(tmp_path)


async def test_propose_speech_emits_proposal(engine):
    eng, events, _ = engine
    await eng.add_segment("Participantes", "Vamos fechar o escopo hoje.")
    text = await eng.propose_speech("comentar")
    assert text
    assert eng.pending_speech is not None
    assert any(e["type"] == "speech_proposal" for e in events)


async def test_authorize_speech_writes_wav_dry_run(engine):
    eng, events, data_dir = engine
    await eng.authorize_speech("Olá, esta é a IA falando.")
    # Sem Piper/dispositivo, cai em dry-run e grava um WAV em data/.
    assert glob.glob(f"{data_dir}/speech_*.wav")
    assert any(e["type"] == "speaking" for e in events)
    # A fala da IA também entra na transcrição.
    assert any(s.speaker == "Athena" for s in eng.transcript)


async def test_cancel_speech_clears_pending(engine):
    eng, events, _ = engine
    await eng.propose_speech("perguntar")
    await eng.cancel_speech()
    assert eng.pending_speech is None
    assert any(e["type"] == "speech_cancelled" for e in events)
