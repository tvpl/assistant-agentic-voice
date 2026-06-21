"""Interface comum de provedor de LLM.

Todo o resto do sistema fala APENAS com `LLMProvider`. Trocar entre Anthropic e
OpenAI é só uma questão de configuração — nenhum outro arquivo precisa mudar.

A classe base centraliza resiliência (timeout + retry com backoff) e métricas de
uso (tokens/latência), de modo que cada provedor concreto só precisa implementar
uma única rodada de inferência em `_complete_once`.
"""
from __future__ import annotations

import abc
import asyncio
import json
import time
from dataclasses import dataclass, field
from typing import Any, AsyncIterator

from ..config import Persona, Settings
from ..logging_config import get_logger

logger = get_logger("llm")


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
class Usage:
    """Tokens consumidos por uma chamada de inferência."""

    input_tokens: int = 0
    output_tokens: int = 0


@dataclass
class LLMResponse:
    text: str = ""
    tool_calls: list[ToolCall] = field(default_factory=list)
    usage: Usage = field(default_factory=Usage)


class LLMProvider(abc.ABC):
    """Contrato implementado por cada provedor concreto."""

    def __init__(self, persona: Persona, settings: Settings) -> None:
        self.persona = persona
        self.settings = settings
        self.model = persona.model.name
        self.temperature = persona.model.temperature
        self.max_tokens = persona.model.max_tokens
        self.timeout_s = settings.llm_timeout_s
        self.max_retries = settings.llm_max_retries

        # Métricas acumuladas (lidas pelo /api/metrics e /api/health).
        self.total_calls = 0
        self.total_input_tokens = 0
        self.total_output_tokens = 0
        self.total_latency_s = 0.0

    async def _complete_once(
        self,
        system: str,
        messages: list[Message],
        tools: list[ToolSpec] | None = None,
    ) -> LLMResponse:
        """Uma única rodada de inferência. Implementado por cada provedor."""
        raise NotImplementedError

    async def complete(
        self,
        system: str,
        messages: list[Message],
        tools: list[ToolSpec] | None = None,
    ) -> LLMResponse:
        """Inferência resiliente: timeout + retry com backoff + métricas.

        Erros transitórios (timeout, rede, rate limit) são tentados novamente com
        atraso exponencial. Falhas definitivas propagam a exceção para o chamador.
        """
        attempt = 0
        delay = 1.0
        while True:
            start = time.monotonic()
            try:
                resp = await asyncio.wait_for(
                    self._complete_once(system, messages, tools),
                    timeout=self.timeout_s,
                )
            except asyncio.CancelledError:
                raise
            except Exception as exc:
                attempt += 1
                if attempt > self.max_retries:
                    logger.error(
                        "LLM falhou após %d tentativa(s): %s", attempt, exc
                    )
                    raise
                logger.warning(
                    "LLM erro (tentativa %d/%d): %s — novo retry em %.1fs",
                    attempt,
                    self.max_retries,
                    exc,
                    delay,
                )
                await asyncio.sleep(delay)
                delay *= 2
                continue

            self.total_calls += 1
            self.total_latency_s += time.monotonic() - start
            self.total_input_tokens += resp.usage.input_tokens
            self.total_output_tokens += resp.usage.output_tokens
            return resp

    async def stream(
        self, system: str, messages: list[Message]
    ) -> AsyncIterator[str]:
        """Gera a resposta em pedaços (deltas de texto).

        Fallback genérico: provedores sem streaming real devolvem o texto inteiro
        de uma vez. Provedores concretos sobrescrevem com streaming verdadeiro.
        """
        resp = await self.complete(system, messages)
        if resp.text:
            yield resp.text

    def metrics(self) -> dict[str, Any]:
        """Resumo de uso acumulado deste provedor."""
        total = self.total_input_tokens + self.total_output_tokens
        avg = round(self.total_latency_s / self.total_calls, 2) if self.total_calls else 0.0
        return {
            "provider": self.persona.model.provider,
            "model": self.model,
            "calls": self.total_calls,
            "input_tokens": self.total_input_tokens,
            "output_tokens": self.total_output_tokens,
            "total_tokens": total,
            "avg_latency_s": avg,
            "cost_usd": estimate_cost(
                self.model, self.total_input_tokens, self.total_output_tokens
            ),
        }

    async def generate_json(self, system: str, prompt: str) -> dict[str, Any]:
        """Helper: pede uma resposta e tenta parsear JSON de forma tolerante.

        Se a primeira resposta não for JSON válido, faz UMA tentativa extra
        pedindo ao modelo para converter o conteúdo em JSON antes de cair no
        fallback `{"_raw": ...}`.
        """
        instruction = (
            prompt
            + "\n\nResponda EXCLUSIVAMENTE com um objeto JSON válido, "
            "sem texto antes ou depois, sem cercas de código."
        )
        resp = await self.complete(system, [Message(role="user", content=instruction)])
        data = _try_parse(resp.text)
        if data is not None:
            return data

        logger.warning("generate_json: resposta não-JSON; tentando auto-corrigir")
        fix = (
            "A resposta abaixo deveria ser um objeto JSON válido, mas não é. "
            "Converta-a em um ÚNICO objeto JSON válido, sem texto extra nem "
            "cercas de código:\n\n" + (resp.text or "")
        )
        resp2 = await self.complete(system, [Message(role="user", content=fix)])
        data2 = _try_parse(resp2.text)
        if data2 is not None:
            return data2

        logger.error("generate_json: não foi possível obter JSON válido após retry")
        return {"_raw": resp2.text}


# Preço aproximado por 1M de tokens (USD): (entrada, saída). Casado por substring
# do nome do modelo; usado só para estimativa de custo/observabilidade.
PRICING: dict[str, tuple[float, float]] = {
    "opus": (15.0, 75.0),
    "sonnet": (3.0, 15.0),
    "haiku": (0.8, 4.0),
    "gpt-4o-mini": (0.15, 0.6),
    "gpt-4o": (2.5, 10.0),
    "gpt-4": (10.0, 30.0),
}
_DEFAULT_PRICE = (1.0, 3.0)


def estimate_cost(model: str, input_tokens: int, output_tokens: int) -> float:
    """Estimativa de custo em USD para um modelo e contagem de tokens."""
    name = (model or "").lower()
    price = next((p for key, p in PRICING.items() if key in name), _DEFAULT_PRICE)
    return round(input_tokens / 1e6 * price[0] + output_tokens / 1e6 * price[1], 4)


def _try_parse(text: str) -> dict[str, Any] | None:
    """Parse de JSON tolerante a cercas de código e texto ao redor.

    Retorna `None` quando não foi possível extrair um objeto JSON (em vez de um
    fallback opaco), para que o chamador possa decidir tentar novamente.
    """
    text = (text or "").strip()
    if text.startswith("```"):
        parts = text.split("```", 2)
        text = parts[1] if len(parts) > 1 else ""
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
    return None


def _loads_loose(text: str) -> dict[str, Any]:
    """Compat: parse tolerante que sempre devolve um dict (com `_raw` no pior caso)."""
    return _try_parse(text) or {"_raw": (text or "").strip()}
