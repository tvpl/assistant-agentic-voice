"""Conector loopback: áudio do sistema + microfone (qualquer plataforma).

Encapsula o `AudioCapture` (loopback + mic, com seleção de dispositivo) e usa o
fluxo de fala do engine (Piper TTS pelo cabo virtual). É o comportamento padrão e
robusto — roda na máquina que está na reunião.
"""
from __future__ import annotations

import asyncio
from typing import Any

from ..logging_config import get_logger
from ..modes import AIState
from .base import MeetingConnector

logger = get_logger("meeting.loopback")


class LoopbackConnector(MeetingConnector):
    name = "loopback"

    def __init__(self, settings, engine) -> None:
        super().__init__(settings, engine)
        self._capture = None
        self._task: asyncio.Task | None = None

    async def start(self, meeting_url: str | None = None) -> dict[str, Any]:
        # Import tardio: hardware/lib de áudio só são exigidos aqui.
        from ..audio.capture import AudioCapture
        from ..stt.whisper_stt import WhisperTranscriber

        transcriber = WhisperTranscriber(self.settings)
        capture = AudioCapture(self.settings, transcriber)
        capture.start()  # valida `soundcard` de forma síncrona; levanta se ausente
        self._capture = capture
        self.engine._capture = capture  # habilita o gate de eco durante a fala da IA
        await self.engine.set_state(AIState.LISTENING)
        self._task = asyncio.create_task(capture.run(self.engine.on_transcription))
        logger.info("Captura loopback iniciada.")
        return self.status()

    async def stop(self) -> dict[str, Any]:
        if self._capture is not None:
            self._capture.stop()
            self._capture = None
        self.engine._capture = None
        await self.engine.set_state(AIState.IDLE)
        return {"connector": self.name, "active": False, "detail": "Captura parada."}

    def status(self) -> dict[str, Any]:
        return {
            "connector": self.name,
            "active": self._capture is not None,
            "detail": "Capturando o áudio do sistema (loopback) + microfone.",
        }
