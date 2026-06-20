"""Estados e modos de operação da IA."""
from __future__ import annotations

from enum import Enum


class Mode(str, Enum):
    """Modo de participação da IA."""

    SILENT = "silent"          # só escuta/transcreve/anota
    COPILOT = "copilot"        # envia insights apenas ao usuário
    PARTICIPANT = "participant"  # pode falar na reunião (com autorização)
    AUTO = "auto"              # pode intervir automaticamente


class AIState(str, Enum):
    """Estado em tempo real exibido no painel."""

    IDLE = "idle"
    LISTENING = "listening"
    PROCESSING = "processing"
    SPEAKING = "speaking"
    WAITING = "waiting"
