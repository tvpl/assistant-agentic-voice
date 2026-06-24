"""Enumeração e teste de dispositivos de áudio (para a tela de configuração).

Import tardio das libs de áudio: em ambientes sem hardware (CI/headless) retorna
listas vazias / dry-run, sem derrubar o servidor.
"""
from __future__ import annotations

from typing import Any

from ..logging_config import get_logger

logger = get_logger("audio.devices")


def list_devices() -> dict[str, Any]:
    """Lista entradas (mic/loopback) e saídas disponíveis."""
    inputs: list[dict[str, Any]] = []
    loopbacks: list[dict[str, Any]] = []
    outputs: list[dict[str, Any]] = []

    try:
        import soundcard as sc

        for mic in sc.all_microphones(include_loopback=True):
            entry = {"id": mic.name, "name": mic.name}
            if getattr(mic, "isloopback", False):
                loopbacks.append(entry)
            else:
                inputs.append(entry)
        for spk in sc.all_speakers():
            outputs.append({"id": spk.name, "name": spk.name})
    except Exception as exc:  # noqa: BLE001
        logger.info("soundcard indisponível para enumerar dispositivos: %s", exc)

    # sounddevice expõe saídas por índice (útil p/ TTS_OUTPUT_DEVICE numérico).
    try:
        import sounddevice as sd

        for idx, dev in enumerate(sd.query_devices()):
            if dev.get("max_output_channels", 0) > 0:
                outputs.append({"id": str(idx), "name": f"[{idx}] {dev['name']}"})
    except Exception as exc:  # noqa: BLE001
        logger.info("sounddevice indisponível para enumerar saídas: %s", exc)

    return {"inputs": inputs, "loopbacks": loopbacks, "outputs": outputs}


def play_test_tone(device: str | None = None, seconds: float = 0.6, freq: int = 440) -> None:
    """Toca um tom curto no dispositivo de saída (confirma o cabo virtual)."""
    import numpy as np
    import sounddevice as sd

    rate = 22050
    t = np.linspace(0, seconds, int(rate * seconds), endpoint=False)
    tone = (0.2 * np.sin(2 * np.pi * freq * t)).astype("float32")
    # device numérico -> índice; senão, nome.
    dev: Any = device
    if device is not None and device.isdigit():
        dev = int(device)
    sd.play(tone, samplerate=rate, device=dev)
    sd.wait()
