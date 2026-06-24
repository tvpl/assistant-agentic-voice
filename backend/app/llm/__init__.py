"""Camada de LLM agnóstica de provedor."""
from __future__ import annotations

from ..config import Persona, Settings
from .base import LLMProvider, LLMResponse, Message, ToolCall, ToolSpec


def build_provider(persona: Persona, settings: Settings) -> LLMProvider:
    """Fábrica que instancia o provedor configurado na persona."""
    provider = persona.model.provider
    if provider == "anthropic":
        from .anthropic_provider import AnthropicProvider

        return AnthropicProvider(persona, settings)
    if provider in ("openai", "openai_compatible"):
        from .openai_provider import OpenAIProvider

        if provider == "openai_compatible" and not (
            persona.model.base_url or settings.openai_base_url
        ):
            raise ValueError(
                "Provedor 'openai_compatible' requer uma Base URL "
                "(ex.: http://localhost:11434/v1)."
            )
        return OpenAIProvider(persona, settings)
    raise ValueError(f"Provedor de LLM desconhecido: {provider!r}")


__all__ = [
    "LLMProvider",
    "LLMResponse",
    "Message",
    "ToolCall",
    "ToolSpec",
    "build_provider",
]
