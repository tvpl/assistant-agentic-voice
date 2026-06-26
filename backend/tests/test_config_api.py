"""Testes da configuração em runtime: store puro + endpoints /api/config."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.config import Persona, Settings, load_persona
from app.config_store import (
    ConfigPatch,
    load_overrides,
    merge_overrides,
    public_config,
    write_overrides,
)


# --- store (funções puras) --------------------------------------------------
def test_merge_skips_empty_and_masked_secrets():
    current = {"openai_api_key": "sk-real", "llm_model": "gpt-4o"}
    merged = merge_overrides(
        current, {"openai_api_key": "", "anthropic_api_key": "********", "llm_model": "gpt-4o-mini"}
    )
    assert merged["openai_api_key"] == "sk-real"  # vazio = manter
    assert "anthropic_api_key" not in merged       # máscara = manter (não setado)
    assert merged["llm_model"] == "gpt-4o-mini"    # valor normal sobrescreve


def test_merge_ignores_unknown_keys():
    assert merge_overrides({}, {"hax": 1, "llm_provider": "openai"}) == {"llm_provider": "openai"}


def test_write_and_load_roundtrip(tmp_path):
    write_overrides(str(tmp_path), {"llm_provider": "openai", "llm_base_url": "http://x/v1"})
    assert load_overrides(str(tmp_path)) == {
        "llm_provider": "openai",
        "llm_base_url": "http://x/v1",
    }


def test_public_config_masks_secrets():
    settings = Settings(_env_file=None, openai_api_key="sk-abcd1234")  # type: ignore[call-arg]
    persona = Persona(name="X")
    cfg = public_config(settings, persona)
    assert cfg["llm"]["openai_api_key"]["configured"] is True
    assert cfg["llm"]["openai_api_key"]["hint"].endswith("1234")
    assert cfg["llm"]["anthropic_api_key"]["configured"] is False


def test_config_patch_maps_ui_fields():
    over = ConfigPatch(provider="openai_compatible", base_url="http://x/v1", model="llama3").to_overrides()
    assert over == {
        "llm_provider": "openai_compatible",
        "llm_base_url": "http://x/v1",
        "llm_model": "llama3",
    }


def test_load_persona_applies_base_url_default():
    settings = Settings(_env_file=None, openai_base_url="http://local/v1", llm_provider="openai")  # type: ignore[call-arg]
    persona = load_persona(settings)
    assert persona.model.base_url == "http://local/v1"


# --- endpoints (TestClient, modo efêmero p/ não gravar em disco) -------------
@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("EPHEMERAL", "true")
    from app.main import app

    with TestClient(app) as c:
        yield c


def test_get_config_returns_sections(client):
    cfg = client.get("/api/config").json()
    for section in ("llm", "transcription", "voice", "audio", "meeting"):
        assert section in cfg


def test_post_config_applies_live(client):
    r = client.post("/api/config", json={"provider": "openai", "model": "gpt-4o-mini"})
    assert r.status_code == 200 and r.json()["ok"] is True
    # /api/health reflete a troca sem reiniciar.
    health = client.get("/api/health").json()
    assert health["provider"] == "openai"
    assert health["model"] == "gpt-4o-mini"


def test_post_config_connector_and_base_url(client):
    client.post(
        "/api/config",
        json={"provider": "openai_compatible", "base_url": "http://localhost:11434/v1",
              "meeting_connector": "teams_bot"},
    )
    cfg = client.get("/api/config").json()
    assert cfg["llm"]["base_url"] == "http://localhost:11434/v1"
    assert cfg["meeting"]["connector"] == "teams_bot"


def test_test_llm_endpoint(client, monkeypatch):
    from app.llm.base import LLMResponse

    class FakeLLM:
        async def complete(self, system, messages, tools=None):
            return LLMResponse(text="ok")

    monkeypatch.setattr("app.llm.build_provider", lambda p, s: FakeLLM())
    body = client.post("/api/config/test-llm").json()
    assert body["ok"] is True
    assert body["sample"] == "ok"
