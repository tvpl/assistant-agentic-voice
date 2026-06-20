"""TTS local com Piper (Fase 3).

Sintetiza texto em áudio e o reproduz no dispositivo de saída escolhido —
normalmente um CABO DE ÁUDIO VIRTUAL (VB-Cable/BlackHole/PulseAudio null-sink)
que esteja selecionado como microfone na plataforma da reunião, fazendo a IA
"falar" para os demais participantes.

Sem o pacote `piper-tts`/modelo ou sem dispositivo de saída (headless/CI), cai
em modo "dry-run": grava um WAV em `fallback_dir` em vez de tocar. Import tardio:
não é necessário para o copiloto em texto (Fase 1).
"""
from __future__ import annotations

import time
import wave
from pathlib import Path


class PiperTTS:
    def __init__(
        self,
        model_path: str,
        output_device: str | None = None,
        fallback_dir: str | None = None,
    ) -> None:
        self.model_path = model_path
        self.output_device = output_device
        self.fallback_dir = fallback_dir or "."
        self._voice = None

    def _load(self):
        if self._voice is None:
            from piper import PiperVoice  # type: ignore

            self._voice = PiperVoice.load(self.model_path)
        return self._voice

    def synthesize_wav(self, text: str, path: str) -> str:
        """Sintetiza `text` e grava um arquivo WAV em `path`."""
        voice = self._load()
        with wave.open(path, "wb") as wf:
            voice.synthesize(text, wf)
        return path

    def speak(self, text: str) -> str:
        """Sintetiza e reproduz no dispositivo de saída (cabo virtual).

        Devolve o caminho do WAV quando cai em dry-run; string vazia ao tocar
        diretamente. Nunca levanta por falta de hardware/lib — registra o WAV.
        """
        try:
            import numpy as np
            import sounddevice as sd

            tmp = str(Path(self.fallback_dir) / "_tts_tmp.wav")
            self.synthesize_wav(text, tmp)
            with wave.open(tmp, "rb") as wf:
                rate = wf.getframerate()
                frames = wf.readframes(wf.getnframes())
            audio = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
            sd.play(audio, samplerate=rate, device=self.output_device)
            sd.wait()
            return ""
        except Exception:
            # Dry-run: grava a fala em data/ para inspeção.
            Path(self.fallback_dir).mkdir(parents=True, exist_ok=True)
            out = str(Path(self.fallback_dir) / f"speech_{int(time.time())}.wav")
            try:
                self.synthesize_wav(text, out)
            except Exception:
                # Sem Piper/modelo: grava um WAV silencioso de marcação.
                _write_silence(out)
            return out


def _write_silence(path: str, seconds: float = 0.3, rate: int = 22050) -> None:
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(rate)
        wf.writeframes(b"\x00\x00" * int(rate * seconds))


def default_model_dir() -> Path:
    return Path(__file__).resolve().parent.parent.parent / "models" / "piper"
