"""Conectores de reunião: como a IA entra, ouve e fala numa reunião.

Dois conectores selecionáveis na tela de config (`meeting_connector`):

- ``loopback``  — captura o áudio do sistema (loopback) + microfone e fala por um
  cabo de áudio virtual. Funciona em **qualquer** plataforma (Teams, Meet, Zoom…),
  sem bot nem custo. É o caminho completo e robusto para áudio ao vivo.
- ``teams_bot`` — bot oficial do Teams via Microsoft Graph (`/communications/calls`).
  Entra/sai da call de fato; a captura de áudio ao vivo dos participantes exige
  *app-hosted media* (infra extra), então sem ela o conector **degrada** com aviso
  claro (mesmo padrão das demais dependências opcionais).
"""
from __future__ import annotations

from ..config import Settings
from .base import MeetingConnector


def build_connector(settings: Settings, engine) -> MeetingConnector:
    """Instancia o conector configurado em `settings.meeting_connector`."""
    name = (settings.meeting_connector or "loopback").lower()
    if name == "teams_bot":
        from .teams_bot import TeamsBotConnector

        return TeamsBotConnector(settings, engine)
    if name == "loopback":
        from .loopback import LoopbackConnector

        return LoopbackConnector(settings, engine)
    raise ValueError(f"Conector de reunião desconhecido: {name!r}")


__all__ = ["MeetingConnector", "build_connector"]
