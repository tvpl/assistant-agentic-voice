"""Testes da Leva 3: modo efêmero, auth por API key, rate limiting e custo."""
from __future__ import annotations

import os

import pytest
from fastapi.testclient import TestClient

from app import main as main_mod
from app.config import Persona, Settings
from app.llm.base import estimate_cost
from app.memory.store import MemoryStore
from app.ratelimit import TokenBucket


# --- rate limiting ----------------------------------------------------------
def test_token_bucket_limits():
    b = TokenBucket(rate_per_min=2)
    assert b.allow() and b.allow()
    assert b.allow() is False


def test_token_bucket_disabled():
    b = TokenBucket(rate_per_min=0)
    assert all(b.allow() for _ in range(100))


# --- modo efêmero -----------------------------------------------------------
def test_ephemeral_writes_nothing(tmp_path):
    mem = MemoryStore(str(tmp_path), ephemeral=True)
    mid = mem.start_meeting("teste")
    mem.add_segment(mid, "Você", "olá", 1.0)
    assert mem.path == ":memory:"
    assert mem.segments_for_meeting(mid)[0]["text"] == "olá"
    # Nenhum arquivo de banco foi criado no disco.
    assert not os.path.exists(os.path.join(str(tmp_path), "memory.db"))


# --- custo ------------------------------------------------------------------
def test_estimate_cost_opus():
    c = estimate_cost("claude-opus-4-8", 1_000_000, 1_000_000)
    assert c == pytest.approx(15.0 + 75.0)


# --- auth por API key (integração) ------------------------------------------
def test_rest_requires_api_key(monkeypatch):
    # A config em runtime (lifespan) lê o ambiente; a auth passa a valer a partir
    # de app.state.settings, populado no startup.
    monkeypatch.setenv("API_KEY", "secret")
    monkeypatch.setenv("EPHEMERAL", "true")
    with TestClient(main_mod.app) as c:
        assert c.get("/api/health").status_code == 401
        ok = c.get("/api/health", headers={"X-API-Key": "secret"})
        assert ok.status_code == 200


# --- alerta de orçamento ----------------------------------------------------
async def test_budget_warning_emitted(monkeypatch):
    from app.agent import engine as engine_mod

    class CostlyLLM:
        def metrics(self):
            return {"cost_usd": 5.0}

    monkeypatch.setattr(engine_mod, "build_provider", lambda p, s: CostlyLLM())
    events: list[dict] = []

    async def emit(ev):
        events.append(ev)

    settings = Settings(_env_file=None, max_cost_usd_per_meeting=1.0)  # type: ignore[call-arg]
    eng = engine_mod.MeetingEngine(Persona(name="A"), settings, emit=emit)
    eng._llm = CostlyLLM()  # type: ignore[assignment]
    from app.modes import AIState

    await eng.set_state(AIState.LISTENING)
    assert any(e["type"] == "budget_warning" for e in events)
