"""Testes da fábrica de provedor de LLM (seleção e erros)."""
from __future__ import annotations

import pytest

from app.config import Persona, Settings
from app.llm import build_provider


def _persona(provider: str) -> Persona:
    p = Persona(name="X")
    p.model.provider = provider  # type: ignore[assignment]
    return p


def test_selects_anthropic_with_key():
    settings = Settings(_env_file=None, anthropic_api_key="sk-test")  # type: ignore[call-arg]
    prov = build_provider(_persona("anthropic"), settings)
    assert prov.__class__.__name__ == "AnthropicProvider"


def test_selects_openai_with_key():
    settings = Settings(_env_file=None, openai_api_key="sk-test")  # type: ignore[call-arg]
    prov = build_provider(_persona("openai"), settings)
    assert prov.__class__.__name__ == "OpenAIProvider"


def test_clear_error_without_key():
    settings = Settings(_env_file=None)  # type: ignore[call-arg]
    with pytest.raises(RuntimeError, match="ANTHROPIC_API_KEY"):
        build_provider(_persona("anthropic"), settings)


def test_unknown_provider_raises():
    persona = Persona(name="X")
    persona.model.provider = "foobar"  # type: ignore[assignment]
    settings = Settings(_env_file=None)  # type: ignore[call-arg]
    with pytest.raises(ValueError, match="desconhecido"):
        build_provider(persona, settings)


def test_openai_compatible_requires_base_url():
    settings = Settings(_env_file=None, openai_api_key="x")  # type: ignore[call-arg]
    with pytest.raises(ValueError, match="base_url|Base URL"):
        build_provider(_persona("openai_compatible"), settings)


def test_openai_compatible_with_base_url_no_key():
    # Servidores locais (Ollama) não exigem chave; base_url habilita o provedor.
    settings = Settings(_env_file=None)  # type: ignore[call-arg]
    persona = _persona("openai_compatible")
    persona.model.base_url = "http://localhost:11434/v1"
    prov = build_provider(persona, settings)
    assert prov.__class__.__name__ == "OpenAIProvider"


def test_openai_base_url_passed_to_client():
    settings = Settings(_env_file=None, openai_api_key="sk-test")  # type: ignore[call-arg]
    persona = _persona("openai")
    persona.model.base_url = "https://proxy.example/v1"
    prov = build_provider(persona, settings)
    assert str(prov._client.base_url).startswith("https://proxy.example")
