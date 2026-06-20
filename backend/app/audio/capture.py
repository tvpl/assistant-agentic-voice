"""Captura de áudio ao vivo do sistema (loopback) e do microfone.

Diarização v1 por FONTE:
  - microfone  -> "Você"
  - loopback   -> "Participantes" (o que sai pela saída de som da reunião)

Roda na máquina local que está na reunião. Usa `soundcard` (cross-platform)
para o loopback e blocos curtos segmentados por VAD de energia simples.

Tudo aqui é importado de forma tardia para não quebrar o boot do servidor em
ambientes sem dispositivos de áudio (ex.: container de CI).
"""
from __future__ import annotations

import asyncio
import queue
import threading
from typing import Awaitable, Callable

import numpy as np

from ..config import Settings
from ..stt.whisper_stt import WhisperTranscriber

SAMPLE_RATE = 16000
BLOCK_SECONDS = 0.5
SILENCE_RMS = 0.005          # limiar de energia para considerar "fala"
MAX_UTTERANCE_SECONDS = 12   # fecha um trecho ao atingir esse tamanho

# Callback assíncrono recebendo (speaker, texto_transcrito).
OnSegment = Callable[[str, str], Awaitable[None]]


class AudioCapture:
    """Captura, segmenta por VAD de energia e transcreve cada trecho."""

    def __init__(self, settings: Settings, transcriber: WhisperTranscriber) -> None:
        self.settings = settings
        self.transcriber = transcriber
        self._threads: list[threading.Thread] = []
        self._stop = threading.Event()
        self._q: "queue.Queue[tuple[str, np.ndarray]]" = queue.Queue()

    # --- API pública ------------------------------------------------------
    def start(self, capture_loopback: bool = True, capture_mic: bool = True) -> None:
        # Valida a dependência de áudio de forma síncrona para que a falha
        # apareça aqui (e vire um erro no painel), e não silenciosamente numa
        # thread — o que faria a captura parecer ativa sem capturar nada.
        import soundcard  # noqa: F401

        self._stop.clear()
        if capture_mic:
            self._threads.append(
                threading.Thread(target=self._mic_loop, name="mic", daemon=True)
            )
        if capture_loopback:
            self._threads.append(
                threading.Thread(
                    target=self._loopback_loop, name="loopback", daemon=True
                )
            )
        for t in self._threads:
            t.start()

    def stop(self) -> None:
        self._stop.set()
        self._threads.clear()

    async def run(self, on_segment: OnSegment) -> None:
        """Loop assíncrono: consome trechos da fila, transcreve e entrega."""
        loop = asyncio.get_running_loop()
        while not self._stop.is_set():
            try:
                speaker, audio = await loop.run_in_executor(
                    None, self._q.get, True, 0.5
                )
            except queue.Empty:
                continue
            text = await loop.run_in_executor(
                None, self.transcriber.transcribe_array, audio, None
            )
            if text:
                await on_segment(speaker, text)

    # --- captura por fonte ------------------------------------------------
    def _mic_loop(self) -> None:
        import soundcard as sc

        mic = sc.default_microphone()
        self._record_source(mic, speaker="Você")

    def _loopback_loop(self) -> None:
        import soundcard as sc

        # Microfone "loopback" do alto-falante padrão = áudio que sai do sistema.
        spk = sc.default_speaker()
        loopback = sc.get_microphone(spk.name, include_loopback=True)
        self._record_source(loopback, speaker="Participantes")

    def _record_source(self, source, speaker: str) -> None:
        block = int(SAMPLE_RATE * BLOCK_SECONDS)
        buf: list[np.ndarray] = []
        voiced = False
        with source.recorder(samplerate=SAMPLE_RATE, channels=1) as rec:
            while not self._stop.is_set():
                data = rec.record(numframes=block).flatten().astype(np.float32)
                rms = float(np.sqrt(np.mean(data**2))) if data.size else 0.0
                if rms >= SILENCE_RMS:
                    buf.append(data)
                    voiced = True
                    too_long = len(buf) * BLOCK_SECONDS >= MAX_UTTERANCE_SECONDS
                    if too_long:
                        self._flush(buf, speaker)
                        buf, voiced = [], False
                elif voiced:
                    # silêncio após fala -> fecha o trecho
                    self._flush(buf, speaker)
                    buf, voiced = [], False

    def _flush(self, buf: list[np.ndarray], speaker: str) -> None:
        if buf:
            self._q.put((speaker, np.concatenate(buf)))
