"""Interface comum de provedor de LLM.

Todo o resto do sistema fala APENAS com `LLMProvider`. Trocar entre Anthropic e
OpenAI é só uma questão de configuração — nenhum outro arquivo precisa mudar.
"""
from __future__ import annotations

import abc
import json
from dataclasses import dataclass, field
from typing import Any

from ..config import Persona, Settings


@dataclass
class Message:
    """Mensagem de conversa, independente de provedor."""

    role: str  # "user" | "assistant"
    content: str


@dataclass
class ToolSpec:
    """Descrição de uma ferramenta que o modelo pode chamar."""

    name: str
    description: str
    input_schema: dict[str, Any]  # JSON Schema


@dataclass
class ToolCall:
    id: str
    name: str
    arguments: dict[str, Any]


@dataclass
class LLMResponse:
    text: str = ""
    tool_calls: list[ToolCall] = field(default_factory=list)


class LLMProvider(abc.ABC):
    """Contrato implementado por cada provedor concreto."""

    def __init__(self, persona: Persona, settings: Settings) -> None:
        self.persona = persona
        self.settings = settings
        self.model = persona.model.name
        self.temperature = persona.model.temperature
        self.max_tokens = persona.model.max_tokens

    @abc.abstractmethod
    async def complete(
        self,
        system: str,
        messages: list[Message],
        tools: list[ToolSpec] | None = None,
    ) -> LLMResponse:
        """Uma rodada de inferência. Pode retornar texto e/ou chamadas de ferramenta."""

    async def generate_json(self, system: str, prompt: str) -> dict[str, Any]:
        """Helper: pede uma resposta e tenta parsear JSON de forma tolerante.

        Usado pelas ferramentas estruturadas (resumo, perguntas, riscos) que
        esperam um objeto JSON previsível.
        """
        instruction = (
            prompt
            + "\n\nResponda EXCLUSIVAMENTE com um objeto JSON válido, "
            "sem texto antes ou depois, sem cercas de código."
        )
        resp = await self.complete(system, [Message(role="user", content=instruction)])
        return _loads_loose(resp.text)


def _loads_loose(text: str) -> dict[str, Any]:
    """Parse de JSON tolerante a cercas de código e texto ao redor."""
    text = (text or "").strip()
    if text.startswith("```"):
        # remove ```json ... ```
        text = text.split("```", 2)
        text = text[1] if len(text) > 1 else ""
        if text.lstrip().startswith("json"):
            text = text.lstrip()[4:]
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1 and end > start:
            try:
                return json.loads(text[start : end + 1])
            except json.JSONDecodeError:
                pass
    return {"_raw": text}
