"""Provedor OpenAI (GPT)."""
from __future__ import annotations

import json
from typing import Any, AsyncIterator

from ..config import Persona, Settings
from .base import LLMProvider, LLMResponse, Message, ToolCall, ToolSpec, Usage


class OpenAIProvider(LLMProvider):
    def __init__(self, persona: Persona, settings: Settings) -> None:
        super().__init__(persona, settings)
        base_url = persona.model.base_url or settings.openai_base_url or None
        compatible = persona.model.provider == "openai_compatible"
        key = settings.openai_api_key
        if not key:
            if compatible:
                # Servidores OpenAI-compatible locais (Ollama/LM Studio/vLLM) costumam
                # ignorar a chave; usamos um placeholder para o SDK não reclamar.
                key = "sk-no-key-required"
            else:
                raise RuntimeError(
                    "OPENAI_API_KEY não configurada. Defina na tela de configuração "
                    "(ou .env) ou troque o provedor."
                )
        from openai import AsyncOpenAI

        self._client = AsyncOpenAI(api_key=key, base_url=base_url)

    async def _complete_once(
        self,
        system: str,
        messages: list[Message],
        tools: list[ToolSpec] | None = None,
    ) -> LLMResponse:
        oai_messages: list[dict[str, Any]] = [{"role": "system", "content": system}]
        oai_messages += [{"role": m.role, "content": m.content} for m in messages]

        kwargs: dict[str, Any] = {
            "model": self.model,
            "max_tokens": self.max_tokens,
            "temperature": self.temperature,
            "messages": oai_messages,
        }
        if tools:
            kwargs["tools"] = [
                {
                    "type": "function",
                    "function": {
                        "name": t.name,
                        "description": t.description,
                        "parameters": t.input_schema,
                    },
                }
                for t in tools
            ]

        resp = await self._client.chat.completions.create(**kwargs)
        choice = resp.choices[0].message

        tool_calls: list[ToolCall] = []
        for tc in choice.tool_calls or []:
            try:
                args = json.loads(tc.function.arguments or "{}")
            except json.JSONDecodeError:
                args = {}
            tool_calls.append(ToolCall(id=tc.id, name=tc.function.name, arguments=args))

        u = getattr(resp, "usage", None)
        usage = Usage(
            input_tokens=getattr(u, "prompt_tokens", 0) or 0,
            output_tokens=getattr(u, "completion_tokens", 0) or 0,
        )
        return LLMResponse(text=choice.content or "", tool_calls=tool_calls, usage=usage)

    async def stream(
        self, system: str, messages: list[Message]
    ) -> AsyncIterator[str]:
        oai_messages: list[dict[str, Any]] = [{"role": "system", "content": system}]
        oai_messages += [{"role": m.role, "content": m.content} for m in messages]
        stream = await self._client.chat.completions.create(
            model=self.model,
            max_tokens=self.max_tokens,
            temperature=self.temperature,
            messages=oai_messages,
            stream=True,
        )
        self.total_calls += 1
        async for chunk in stream:
            if not chunk.choices:
                continue
            delta = chunk.choices[0].delta.content
            if delta:
                yield delta
