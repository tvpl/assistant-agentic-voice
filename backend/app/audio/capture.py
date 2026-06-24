"""Captura de áudio ao vivo do sistema (loopback) e do microfone.

Diarização v1 por FONTE:
  - microfone  -> "Você"
  - loopback   -> "Participantes" (o que sai pela saída de som da reunião)

Roda na máquina local que está na reunião. Usa `soundcard` (cross-platform)
para o loopback e blocos curtos segmentados por VAD (webrtcvad, com fallback de
energia). Emite transcrições PARCIAIS (texto interino) enquanto a pessoa fala e
uma transcrição FINAL ao fechar o trecho.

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
from .vad import VAD

SAMPLE_RATE = 16000
BLOCK_SECONDS = 0.5
MAX_UTTERANCE_SECONDS = 12   # fecha um trecho ao atingir esse tamanho
PARTIAL_SECONDS = 1.0        # intervalo entre transcrições parciais

# Callback assíncrono recebendo (speaker, texto, is_final).
OnSegment = Callable[[str, str, bool], Awaitable[None]]


class AudioCapture:
    """Captura, segmenta por VAD e transcreve cada trecho (parcial + final)."""

    def __init__(self, settings: Settings, transcriber: WhisperTranscriber) -> None:
        self.settings = settings
        self.transcriber = transcriber
        self._threads: list[threading.Thread] = []
        self._stop = threading.Event()
        self._muted = threading.Event()  # gate de eco: silencia o mic na fala da IA
        self._vad = VAD(SAMPLE_RATE)
        self._q: "queue.Queue[tuple[str, np.ndarray, bool]]" = queue.Queue()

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

    def mute_mic(self) -> None:
        """Silencia a captura do microfone (durante a fala da IA — anti-eco)."""
        self._muted.set()

    def unmute_mic(self) -> None:
        self._muted.clear()

    async def run(self, on_segment: OnSegment) -> None:
        """Loop assíncrono: consome trechos da fila, transcreve e entrega."""
        loop = asyncio.get_running_loop()
        while not self._stop.is_set():
            try:
                speaker, audio, is_final = await loop.run_in_executor(
                    None, self._q.get, True, 0.5
                )
            except queue.Empty:
                continue
            lang = self.settings.whisper_language or None
            text = await loop.run_in_executor(
                None, self.transcriber.transcribe_array, audio, lang
            )
            if text:
                await on_segment(speaker, text, is_final)

    # --- captura por fonte ------------------------------------------------
    def _mic_loop(self) -> None:
        import soundcard as sc

        name = self.settings.audio_input_device
        mic = sc.get_microphone(name) if name else sc.default_microphone()
        self._record_source(mic, speaker="Você", gated=True)

    def _loopback_loop(self) -> None:
        import soundcard as sc

        # Microfone "loopback" do alto-falante = áudio que sai do sistema. Permite
        # escolher o dispositivo na config; senão, usa o alto-falante padrão.
        name = self.settings.audio_loopback_device
        if name:
            loopback = sc.get_microphone(name, include_loopback=True)
        else:
            spk = sc.default_speaker()
            loopback = sc.get_microphone(spk.name, include_loopback=True)
        self._record_source(loopback, speaker="Participantes", gated=False)

    def _record_source(self, source, speaker: str, gated: bool) -> None:
        block = int(SAMPLE_RATE * BLOCK_SECONDS)
        partial_every = max(1, int(PARTIAL_SECONDS / BLOCK_SECONDS))
        buf: list[np.ndarray] = []
        voiced = False
        since_partial = 0
        with source.recorder(samplerate=SAMPLE_RATE, channels=1) as rec:
            while not self._stop.is_set():
                data = rec.record(numframes=block).flatten().astype(np.float32)
                # Gate de eco: enquanto a IA fala, o mic é tratado como silêncio.
                muted = gated and self._muted.is_set()
                if not muted and self._vad.is_speech(data):
                    buf.append(data)
                    voiced = True
                    since_partial += 1
                    if since_partial >= partial_every:
                        self._flush(buf, speaker, is_final=False)
                        since_partial = 0
                    if len(buf) * BLOCK_SECONDS >= MAX_UTTERANCE_SECONDS:
                        self._flush(buf, speaker, is_final=True)
                        buf, voiced, since_partial = [], False, 0
                elif voiced:
                    # silêncio após fala -> fecha o trecho (final)
                    self._flush(buf, speaker, is_final=True)
                    buf, voiced, since_partial = [], False, 0

    def _flush(self, buf: list[np.ndarray], speaker: str, is_final: bool) -> None:
        if buf:
            self._q.put((speaker, np.concatenate(buf), is_final))
