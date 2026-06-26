"""Configuração editável em runtime.

A tela de configuração do painel grava um JSON (`data/config.json`) que é
sobreposto ao `.env` na inicialização e a cada alteração — **sem reiniciar** o
servidor. O `.env` passa a ser apenas *bootstrap* opcional.

Precedência: defaults do `Settings` → variáveis de ambiente/`.env` → `config.json`.
Segredos nunca voltam em claro pelo `GET /api/config` (são mascarados).
"""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from pydantic import BaseModel

from .config import Persona, Settings

# Campos de `Settings` que a tela de config pode gravar.
SETTINGS_KEYS: set[str] = {
    "anthropic_api_key",
    "openai_api_key",
    "openai_base_url",
    "anthropic_base_url",
    "llm_provider",
    "llm_model",
    "llm_base_url",
    "llm_temperature",
    "llm_max_tokens",
    "llm_timeout_s",
    "llm_max_retries",
    "whisper_model",
    "whisper_device",
    "whisper_compute_type",
    "whisper_beam_size",
    "whisper_language",
    "tts_enabled",
    "tts_model_path",
    "tts_output_device",
    "audio_input_device",
    "audio_loopback_device",
    "meeting_connector",
    "teams_tenant_id",
    "teams_client_id",
    "teams_client_secret",
    "teams_bot_endpoint",
    "teams_default_meeting_url",
}

# Segredos: mascarados na leitura; valor vazio/máscara na escrita = "manter".
SECRET_KEYS: set[str] = {"anthropic_api_key", "openai_api_key", "teams_client_secret"}
MASK = "********"


def config_path(data_dir: str) -> Path:
    return Path(data_dir) / "config.json"


def load_overrides(data_dir: str) -> dict[str, Any]:
    """Lê o JSON de configuração (apenas chaves conhecidas)."""
    path = config_path(data_dir)
    if not path.exists():
        return {}
    try:
        raw = json.loads(path.read_text("utf-8")) or {}
    except (json.JSONDecodeError, OSError):
        return {}
    return {k: v for k, v in raw.items() if k in SETTINGS_KEYS}


def build_runtime_settings() -> Settings:
    """`Settings` com o `config.json` sobreposto ao ambiente."""
    base = Settings()  # env + .env
    overrides = load_overrides(base.data_dir)
    if not overrides:
        return base
    # kwargs do construtor têm prioridade sobre o ambiente no pydantic-settings.
    return Settings(**overrides)  # type: ignore[arg-type]


def merge_overrides(current: dict[str, Any], patch: dict[str, Any]) -> dict[str, Any]:
    """Mescla `patch` em `current` (pura). Ignora chaves desconhecidas e segredos
    vazios/mascarados (que significam "manter o valor atual")."""
    out = dict(current)
    for key, value in patch.items():
        if key not in SETTINGS_KEYS:
            continue
        if key in SECRET_KEYS and (value is None or value in ("", MASK)):
            continue
        out[key] = value
    return out


def write_overrides(data_dir: str, overrides: dict[str, Any]) -> None:
    """Grava o dicionário de overrides em `config.json` de forma atômica."""
    path = config_path(data_dir)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(overrides, indent=2, ensure_ascii=False), "utf-8")
    os.replace(tmp, path)


def save_overrides(data_dir: str, patch: dict[str, Any], ephemeral: bool = False) -> dict[str, Any]:
    """Mescla `patch` no JSON em disco e grava (a menos que efêmero). Devolve o merge."""
    merged = merge_overrides(load_overrides(data_dir), patch)
    if not ephemeral:
        write_overrides(data_dir, merged)
    return merged


def _mask(value: str | None) -> dict[str, Any]:
    if not value:
        return {"configured": False, "hint": ""}
    return {"configured": True, "hint": "…" + value[-4:] if len(value) >= 4 else "…"}


def public_config(settings: Settings, persona: Persona) -> dict[str, Any]:
    """Config editável atual, com segredos mascarados — para o `GET /api/config`."""
    m = persona.model
    return {
        "llm": {
            "provider": m.provider,
            "model": m.name,
            "base_url": m.base_url or "",
            "temperature": m.temperature,
            "max_tokens": m.max_tokens,
            "timeout_s": settings.llm_timeout_s,
            "max_retries": settings.llm_max_retries,
            "openai_api_key": _mask(settings.openai_api_key),
            "anthropic_api_key": _mask(settings.anthropic_api_key),
        },
        "transcription": {
            "whisper_model": settings.whisper_model,
            "whisper_device": settings.whisper_device,
            "whisper_compute_type": settings.whisper_compute_type,
            "whisper_beam_size": settings.whisper_beam_size,
            "whisper_language": settings.whisper_language or "",
        },
        "voice": {
            "tts_enabled": settings.tts_enabled,
            "tts_model_path": settings.tts_model_path,
            "tts_output_device": settings.tts_output_device or "",
        },
        "audio": {
            "input_device": settings.audio_input_device or "",
            "loopback_device": settings.audio_loopback_device or "",
        },
        "meeting": {
            "connector": settings.meeting_connector,
            "teams_tenant_id": settings.teams_tenant_id or "",
            "teams_client_id": settings.teams_client_id or "",
            "teams_client_secret": _mask(settings.teams_client_secret),
            "teams_bot_endpoint": settings.teams_bot_endpoint or "",
            "teams_default_meeting_url": settings.teams_default_meeting_url or "",
        },
    }


class ConfigPatch(BaseModel):
    """Corpo do `POST /api/config`. Campos da UI mapeados p/ chaves de `Settings`."""

    # LLM
    provider: str | None = None
    model: str | None = None
    base_url: str | None = None
    temperature: float | None = None
    max_tokens: int | None = None
    timeout_s: float | None = None
    max_retries: int | None = None
    openai_api_key: str | None = None
    anthropic_api_key: str | None = None
    # Transcrição
    whisper_model: str | None = None
    whisper_device: str | None = None
    whisper_compute_type: str | None = None
    whisper_beam_size: int | None = None
    whisper_language: str | None = None
    # Voz
    tts_enabled: bool | None = None
    tts_model_path: str | None = None
    tts_output_device: str | None = None
    # Áudio
    audio_input_device: str | None = None
    audio_loopback_device: str | None = None
    # Reunião / Teams
    meeting_connector: str | None = None
    teams_tenant_id: str | None = None
    teams_client_id: str | None = None
    teams_client_secret: str | None = None
    teams_bot_endpoint: str | None = None
    teams_default_meeting_url: str | None = None

    def to_overrides(self) -> dict[str, Any]:
        """Traduz os campos da UI para o dicionário de chaves de `Settings`."""
        # Mapeamento dos campos LLM da UI -> chaves llm_* de Settings.
        ui_to_settings = {
            "provider": "llm_provider",
            "model": "llm_model",
            "base_url": "llm_base_url",
            "temperature": "llm_temperature",
            "max_tokens": "llm_max_tokens",
            "timeout_s": "llm_timeout_s",
            "max_retries": "llm_max_retries",
        }
        out: dict[str, Any] = {}
        data = self.model_dump(exclude_none=True)
        for field, value in data.items():
            key = ui_to_settings.get(field, field)
            out[key] = value
        return out


__all__ = [
    "ConfigPatch",
    "SETTINGS_KEYS",
    "build_runtime_settings",
    "load_overrides",
    "merge_overrides",
    "public_config",
    "save_overrides",
    "write_overrides",
]
