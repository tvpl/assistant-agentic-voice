"""Contrato comum dos conectores de reunião."""
from __future__ import annotations

import abc
from typing import Any

from ..config import Settings


class MeetingConnector(abc.ABC):
    """Abstrai entrar/ouvir/falar numa reunião.

    O `engine` (MeetingEngine) é a fonte de verdade da transcrição e da fala; o
    conector apenas alimenta `engine.on_transcription(...)` e, quando aplicável,
    gerencia o gate de eco via `engine._capture`.
    """

    name = "base"

    def __init__(self, settings: Settings, engine) -> None:
        self.settings = settings
        self.engine = engine

    @abc.abstractmethod
    async def start(self, meeting_url: str | None = None) -> dict[str, Any]:
        """Começa a ouvir/entra na reunião. Devolve o status do conector."""

    @abc.abstractmethod
    async def stop(self) -> dict[str, Any]:
        """Para de ouvir/sai da reunião."""

    @abc.abstractmethod
    def status(self) -> dict[str, Any]:
        """Status atual (`{connector, active, detail, ...}`)."""
