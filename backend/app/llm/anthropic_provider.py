"""Provedor Anthropic (Claude)."""
from __future__ import annotations

from typing import Any, AsyncIterator

from ..config import Persona, Settings
from .base import LLMProvider, LLMResponse, Message, ToolCall, ToolSpec, Usage


class AnthropicProvider(LLMProvider):
    def __init__(self, persona: Persona, settings: Settings) -> None:
        super().__init__(persona, settings)
        if not settings.anthropic_api_key:
            raise RuntimeError(
                "ANTHROPIC_API_KEY não configurada. Defina no .env ou use LLM_PROVIDER=openai."
            )
        # Import tardio para não exigir o SDK quando se usa outro provedor.
        from anthropic import AsyncAnthropic

        base_url = persona.model.base_url or settings.anthropic_base_url or None
        self._client = AsyncAnthropic(api_key=settings.anthropic_api_key, base_url=base_url)

    async def _complete_once(
        self,
        system: str,
        messages: list[Message],
        tools: list[ToolSpec] | None = None,
    ) -> LLMResponse:
        kwargs: dict[str, Any] = {
            "model": self.model,
            "max_tokens": self.max_tokens,
            "temperature": self.temperature,
            "system": system,
            "messages": [{"role": m.role, "content": m.content} for m in messages],
        }
        if tools:
            kwargs["tools"] = [
                {
                    "name": t.name,
                    "description": t.description,
                    "input_schema": t.input_schema,
                }
                for t in tools
            ]

        resp = await self._client.messages.create(**kwargs)

        text_parts: list[str] = []
        tool_calls: list[ToolCall] = []
        for block in resp.content:
            if block.type == "text":
                text_parts.append(block.text)
            elif block.type == "tool_use":
                tool_calls.append(
                    ToolCall(id=block.id, name=block.name, arguments=dict(block.input))
                )
        usage = Usage(
            input_tokens=getattr(resp.usage, "input_tokens", 0) or 0,
            output_tokens=getattr(resp.usage, "output_tokens", 0) or 0,
        )
        return LLMResponse(text="".join(text_parts), tool_calls=tool_calls, usage=usage)

    async def stream(
        self, system: str, messages: list[Message]
    ) -> AsyncIterator[str]:
        async with self._client.messages.stream(
            model=self.model,
            max_tokens=self.max_tokens,
            temperature=self.temperature,
            system=system,
            messages=[{"role": m.role, "content": m.content} for m in messages],
        ) as stream:
            async for text in stream.text_stream:
                if text:
                    yield text
            final = await stream.get_final_message()
            self.total_calls += 1
            self.total_input_tokens += getattr(final.usage, "input_tokens", 0) or 0
            self.total_output_tokens += getattr(final.usage, "output_tokens", 0) or 0
