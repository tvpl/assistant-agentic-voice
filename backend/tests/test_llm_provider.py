"""Testes da abstração de provedor com um provedor fake (sem rede)."""
from __future__ import annotations

import pytest

from app.config import Persona, Settings
from app.llm.base import LLMProvider, LLMResponse, Message, ToolSpec


class FakeProvider(LLMProvider):
    """Provedor de teste: ecoa um JSON fixo, sem chamar API externa."""

    def __init__(self, persona, settings, reply: str) -> None:
        super().__init__(persona, settings)
        self.reply = reply
        self.calls: list[tuple[str, list[Message]]] = []

    async def complete(self, system, messages, tools=None) -> LLMResponse:
        self.calls.append((system, messages))
        return LLMResponse(text=self.reply)


@pytest.fixture
def persona() -> Persona:
    return Persona(name="Athena", language="pt-BR")


@pytest.fixture
def settings() -> Settings:
    return Settings(_env_file=None)  # type: ignore[call-arg]


async def test_generate_json_parses_plain(persona, settings):
    prov = FakeProvider(persona, settings, '{"resumo": "ok", "temas": ["a"]}')
    data = await prov.generate_json("sys", "resuma")
    assert data["resumo"] == "ok"
    assert data["temas"] == ["a"]


async def test_generate_json_strips_code_fences(persona, settings):
    prov = FakeProvider(persona, settings, '```json\n{"x": 1}\n```')
    data = await prov.generate_json("sys", "x")
    assert data["x"] == 1


async def test_generate_json_extracts_embedded_object(persona, settings):
    prov = FakeProvider(persona, settings, 'Claro! Aqui: {"y": 2} pronto.')
    data = await prov.generate_json("sys", "y")
    assert data["y"] == 2


def test_toolspec_shape():
    spec = ToolSpec(name="t", description="d", input_schema={"type": "object"})
    assert spec.name == "t"
    assert spec.input_schema["type"] == "object"
