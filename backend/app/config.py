"""Configuração central: settings de ambiente + carregamento da persona (YAML)."""
from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal

import yaml
from pydantic import BaseModel, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Configuração via variáveis de ambiente (.env)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Chaves de API — só a do provedor escolhido é obrigatória.
    anthropic_api_key: str | None = None
    openai_api_key: str | None = None

    # Sobrescritas opcionais da persona (a tela de config grava aqui).
    llm_provider: str | None = None   # anthropic | openai | openai_compatible
    llm_model: str | None = None
    llm_base_url: str | None = None   # URL custom (OpenAI Compatible / proxy / self-host)
    llm_temperature: float | None = None
    llm_max_tokens: int | None = None

    # URLs base por provedor (bootstrap via .env; a tela de config usa llm_base_url).
    openai_base_url: str | None = None
    anthropic_base_url: str | None = None

    # Resiliência das chamadas de LLM.
    llm_timeout_s: float = 60.0       # timeout por chamada de inferência
    llm_max_retries: int = 2          # tentativas extras em erro transitório

    # CORS: origens permitidas (separadas por vírgula). "*" libera tudo (dev).
    allowed_origins: str = "*"

    # Nível de log (DEBUG, INFO, WARNING, ERROR).
    log_level: str = "INFO"

    # Integração opcional com o Notion (exportar ata). Sem isto, o endpoint
    # responde com instruções de configuração (mesmo padrão "opcional" do TTS).
    notion_api_key: str | None = None
    notion_parent_page_id: str | None = None

    # Caminho do template de persona.
    persona_file: str = str(BACKEND_DIR / "personas" / "default.yaml")

    # STT (faster-whisper). cpu/cuda; modelos: tiny, base, small, medium, large-v3.
    whisper_model: str = "small"
    whisper_device: str = "cpu"
    whisper_compute_type: str = "int8"
    whisper_beam_size: int = 1          # 1 = rápido; 5 = mais preciso
    whisper_language: str | None = None  # None = detecção automática

    # Dispositivos de áudio (None = padrão do sistema). Nomes do `soundcard`.
    audio_input_device: str | None = None     # microfone ("Você")
    audio_loopback_device: str | None = None   # saída do sistema ("Participantes")

    # Conector de reunião: como a IA entra/ouve/fala.
    #   loopback  -> captura o áudio do sistema + cabo virtual (qualquer plataforma)
    #   teams_bot -> bot oficial do Teams via Microsoft Graph (requer Azure)
    meeting_connector: str = "loopback"
    teams_tenant_id: str | None = None
    teams_client_id: str | None = None
    teams_client_secret: str | None = None
    teams_bot_endpoint: str | None = None
    teams_default_meeting_url: str | None = None

    # Servidor
    host: str = "0.0.0.0"
    port: int = 8000

    # Armazenamento da memória de longo prazo (Fase 2).
    data_dir: str = str(BACKEND_DIR / "data")

    # Privacidade & segurança.
    ephemeral: bool = False             # não persiste nada em disco (SQLite :memory:)
    api_key: str | None = None          # se definido, exige X-API-Key / ?key= no WS
    rate_limit_per_min: int = 120       # comandos/min por conexão (0 = sem limite)
    max_cost_usd_per_meeting: float = 0.0  # alerta de custo (0 = desabilitado)

    # TTS / voz (Fase 3). Sem dispositivo, a fala é gravada como WAV em data/.
    tts_enabled: bool = True
    tts_model_path: str = str(BACKEND_DIR / "models" / "piper" / "voice.onnx")
    tts_output_device: str | None = None


# --------------------------------------------------------------------------- #
# Modelos da persona
# --------------------------------------------------------------------------- #
class Personality(BaseModel):
    tone: str = ""
    style: str = ""
    values: list[str] = Field(default_factory=list)
    opinions: bool = True
    limits: list[str] = Field(default_factory=list)


class Behavior(BaseModel):
    default_mode: Literal["silent", "copilot", "participant", "auto"] = "copilot"
    summary_interval_minutes: int = 5
    intervention_threshold: float = 0.7
    intervention_triggers: list[str] = Field(default_factory=list)
    # Janelas de contexto (minutos) — configuráveis por persona.
    chat_context_minutes: float = 15.0       # contexto recente no chat privado
    sentiment_window_minutes: float = 10.0   # trecho analisado no sentimento


class ModelConfig(BaseModel):
    provider: Literal["anthropic", "openai", "openai_compatible"] = "anthropic"
    name: str = "claude-opus-4-8"
    temperature: float = 0.4
    max_tokens: int = 1500
    base_url: str | None = None  # endpoint custom (OpenAI Compatible / proxy / self-host)


class Persona(BaseModel):
    name: str = "Assistant"
    role: str = ""
    language: str = "pt-BR"
    personality: Personality = Field(default_factory=Personality)
    expertise: list[str] = Field(default_factory=list)
    knowledge_base: dict[str, Any] = Field(default_factory=dict)
    behavior: Behavior = Field(default_factory=Behavior)
    model: ModelConfig = Field(default_factory=ModelConfig)


def load_persona(settings: Settings) -> Persona:
    """Carrega a persona do YAML e aplica sobrescritas do ambiente."""
    path = Path(settings.persona_file)
    raw: dict[str, Any] = {}
    if path.exists():
        raw = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    persona = Persona(**raw)

    # Sobrescritas via .env / tela de config têm prioridade sobre o YAML.
    m = persona.model
    if settings.llm_provider:
        m.provider = settings.llm_provider  # type: ignore[assignment]
    if settings.llm_model:
        m.name = settings.llm_model
    if settings.llm_temperature is not None:
        m.temperature = settings.llm_temperature
    if settings.llm_max_tokens is not None:
        m.max_tokens = settings.llm_max_tokens
    # base_url: valor unificado (tela de config) vence; senão, default por provedor.
    base = settings.llm_base_url
    if not base:
        if m.provider in ("openai", "openai_compatible"):
            base = settings.openai_base_url
        elif m.provider == "anthropic":
            base = settings.anthropic_base_url
    if base:
        m.base_url = base
    return persona


@lru_cache
def get_settings() -> Settings:
    return Settings()


@lru_cache
def get_persona() -> Persona:
    return load_persona(get_settings())


def ensure_data_dir() -> Path:
    d = Path(get_settings().data_dir)
    d.mkdir(parents=True, exist_ok=True)
    return d


# Garante que o diretório de dados exista ao importar (útil em dev).
os.makedirs(get_settings().data_dir, exist_ok=True)
