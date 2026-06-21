"""Detecção de atividade de voz (VAD).

Usa `webrtcvad` quando disponível (extra `audio`); caso contrário, cai num
detector de energia (RMS) — o mesmo critério histórico da captura. Mantém a
captura funcionando em qualquer ambiente e é testável sem dependências de áudio.
"""
from __future__ import annotations

import numpy as np

# Limiar de energia do fallback (igual ao histórico em capture.py).
FALLBACK_RMS = 0.005


class VAD:
    """Decide se um bloco de áudio contém fala.

    `aggressiveness`: 0..3 (quanto maior, mais agressivo a cortar não-fala).
    """

    def __init__(self, sample_rate: int = 16000, aggressiveness: int = 2) -> None:
        self.sample_rate = sample_rate
        self._vad = None
        self._available: bool | None = None
        try:
            import webrtcvad  # type: ignore

            self._vad = webrtcvad.Vad(aggressiveness)
            self._available = True
        except Exception:
            self._available = False

    @property
    def backend(self) -> str:
        return "webrtcvad" if self._available else "rms"

    def is_speech(self, block: np.ndarray) -> bool:
        """Recebe um bloco float32 mono (-1..1) e diz se há fala."""
        if block is None or block.size == 0:
            return False
        if self._available and self._vad is not None:
            return self._webrtc_is_speech(block)
        rms = float(np.sqrt(np.mean(block.astype(np.float32) ** 2)))
        return rms >= FALLBACK_RMS

    def _webrtc_is_speech(self, block: np.ndarray) -> bool:
        # webrtcvad exige PCM16 e frames de 10/20/30 ms. Analisamos o bloco em
        # janelas de 30 ms e consideramos "fala" se qualquer janela for voz.
        pcm16 = np.clip(block, -1.0, 1.0)
        pcm16 = (pcm16 * 32767).astype(np.int16)
        frame_len = int(self.sample_rate * 0.03)  # 30 ms
        if frame_len <= 0:
            return False
        for start in range(0, len(pcm16) - frame_len + 1, frame_len):
            frame = pcm16[start : start + frame_len].tobytes()
            try:
                if self._vad.is_speech(frame, self.sample_rate):
                    return True
            except Exception:
                # Tamanho de frame inválido etc. → ignora esta janela.
                continue
        return False
