"""TTS local com Piper (Fase 3).

Sintetiza texto em áudio e o reproduz no dispositivo de saída escolhido —
normalmente um CABO DE ÁUDIO VIRTUAL (VB-Cable/BlackHole/PulseAudio null-sink)
que esteja selecionado como microfone na plataforma da reunião, fazendo a IA
"falar" para os demais participantes.

Import tardio: não é necessário para o copiloto em texto (Fase 1).
"""
from __future__ import annotations

from pathlib import Path


class PiperTTS:
    def __init__(self, model_path: str, output_device: str | None = None) -> None:
        self.model_path = model_path
        self.output_device = output_device

    def synthesize(self, text: str) -> "bytes":
        """Gera áudio WAV (PCM) para o texto. Requer o pacote `piper-tts`."""
        from piper import PiperVoice  # type: ignore

        voice = PiperVoice.load(self.model_path)
        chunks = b"".join(voice.synthesize_stream_raw(text))
        return chunks

    def speak(self, text: str) -> None:
        """Sintetiza e reproduz no dispositivo de saída (cabo virtual)."""
        import io
        import wave

        import numpy as np
        import sounddevice as sd

        raw = self.synthesize(text)
        with wave.open(io.BytesIO(raw)) as wf:  # pragma: no cover - depende de hardware
            rate = wf.getframerate()
            frames = wf.readframes(wf.getnframes())
        audio = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
        sd.play(audio, samplerate=rate, device=self.output_device)
        sd.wait()


def default_model_dir() -> Path:
    return Path(__file__).resolve().parent.parent.parent / "models" / "piper"
