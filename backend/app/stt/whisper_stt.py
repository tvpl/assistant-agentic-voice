"""Wrapper de transcrição local sobre faster-whisper.

Carregado de forma tardia: o servidor sobe mesmo sem o modelo instalado, e o
Whisper só é inicializado quando a captura ao vivo (ou transcrição de arquivo)
é realmente usada.
"""
from __future__ import annotations

from typing import TYPE_CHECKING

import numpy as np

from ..config import Settings

if TYPE_CHECKING:  # pragma: no cover
    from faster_whisper import WhisperModel


class WhisperTranscriber:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._model: "WhisperModel | None" = None

    def _ensure_model(self) -> "WhisperModel":
        if self._model is None:
            from faster_whisper import WhisperModel

            self._model = WhisperModel(
                self.settings.whisper_model,
                device=self.settings.whisper_device,
                compute_type=self.settings.whisper_compute_type,
            )
        return self._model

    def transcribe_array(
        self, audio: "np.ndarray", language: str | None = None
    ) -> str:
        """Transcreve um array float32 mono 16kHz e devolve o texto."""
        model = self._ensure_model()
        segments, _ = model.transcribe(
            audio,
            language=language or self.settings.whisper_language,
            vad_filter=True,
            beam_size=self.settings.whisper_beam_size,
        )
        return " ".join(seg.text.strip() for seg in segments).strip()

    def transcribe_file(self, path: str, language: str | None = None) -> list[dict]:
        """Transcreve um arquivo de áudio, devolvendo segmentos com timestamps."""
        model = self._ensure_model()
        segments, _ = model.transcribe(path, language=language, vad_filter=True)
        return [
            {"start": seg.start, "end": seg.end, "text": seg.text.strip()}
            for seg in segments
        ]
