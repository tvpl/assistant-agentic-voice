"""Conector do bot oficial do Teams (Microsoft Graph).

Plano de controle real: autentica como aplicativo (client credentials) e entra/sai
de uma call via `POST/DELETE /communications/calls`.

> Limite honesto: capturar o **áudio ao vivo dos participantes** como bot exige
> *app-hosted media* (SDK de mídia em tempo real, hoje .NET/Windows, rodando num
> serviço de mídia próprio). Sem essa infra, este conector **entra/sai e reporta
> status**, mas não transcreve o áudio ao vivo — degradando com um aviso claro,
> no mesmo padrão das demais dependências opcionais do projeto. Para áudio ao vivo
> sem infra extra, use o conector `loopback`.
"""
from __future__ import annotations

from typing import Any

from ..logging_config import get_logger
from .base import MeetingConnector

logger = get_logger("meeting.teams")

_GRAPH = "https://graph.microsoft.com/v1.0"
_MEDIA_NOTICE = (
    "Conectado ao plano de controle do Teams. A transcrição ao vivo do áudio dos "
    "participantes exige app-hosted media (infra de mídia .NET) — use o conector "
    "'loopback' para áudio ao vivo sem infra extra."
)


class TeamsBotConnector(MeetingConnector):
    name = "teams_bot"

    def __init__(self, settings, engine) -> None:
        super().__init__(settings, engine)
        self._call_id: str | None = None
        self._joined = False

    def _missing_credentials(self) -> list[str]:
        s = self.settings
        pairs = {
            "teams_tenant_id": s.teams_tenant_id,
            "teams_client_id": s.teams_client_id,
            "teams_client_secret": s.teams_client_secret,
        }
        return [k for k, v in pairs.items() if not v]

    async def _get_token(self, client) -> str:
        s = self.settings
        url = f"https://login.microsoftonline.com/{s.teams_tenant_id}/oauth2/v2.0/token"
        resp = await client.post(
            url,
            data={
                "client_id": s.teams_client_id,
                "client_secret": s.teams_client_secret,
                "scope": "https://graph.microsoft.com/.default",
                "grant_type": "client_credentials",
            },
        )
        resp.raise_for_status()
        return resp.json()["access_token"]

    async def start(self, meeting_url: str | None = None) -> dict[str, Any]:
        missing = self._missing_credentials()
        if missing:
            detail = (
                "Bot do Teams não configurado — faltam: "
                + ", ".join(missing)
                + ". Preencha as credenciais do Azure na tela de configuração."
            )
            logger.warning(detail)
            return {"connector": self.name, "active": False, "configured": False, "detail": detail}

        url = meeting_url or self.settings.teams_default_meeting_url
        if not url:
            return {
                "connector": self.name,
                "active": False,
                "configured": True,
                "detail": "Informe a URL da reunião do Teams para entrar.",
            }

        try:
            import httpx

            async with httpx.AsyncClient(timeout=20.0) as client:
                token = await self._get_token(client)
                headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
                payload = {
                    "@odata.type": "#microsoft.graph.call",
                    "callbackUri": self.settings.teams_bot_endpoint or "",
                    "requestedModalities": ["audio"],
                    "mediaConfig": {"@odata.type": "#microsoft.graph.serviceHostedMediaConfig"},
                    "meetingInfo": {
                        "@odata.type": "#microsoft.graph.organizerMeetingInfo",
                        "joinWebUrl": url,
                    },
                }
                resp = await client.post(f"{_GRAPH}/communications/calls", headers=headers, json=payload)
                resp.raise_for_status()
                self._call_id = (resp.json() or {}).get("id")
                self._joined = True
                logger.info("Bot do Teams entrou na call %s", self._call_id)
        except Exception as exc:  # noqa: BLE001 — degrada com aviso, não derruba
            logger.warning("Falha ao entrar na call do Teams (degradando): %s", exc)
            return {
                "connector": self.name,
                "active": False,
                "configured": True,
                "detail": f"Não foi possível entrar na call do Teams: {exc}",
            }

        return self.status()

    async def stop(self) -> dict[str, Any]:
        if self._call_id and not self._missing_credentials():
            try:
                import httpx

                async with httpx.AsyncClient(timeout=20.0) as client:
                    token = await self._get_token(client)
                    await client.delete(
                        f"{_GRAPH}/communications/calls/{self._call_id}",
                        headers={"Authorization": f"Bearer {token}"},
                    )
            except Exception as exc:  # noqa: BLE001
                logger.warning("Falha ao sair da call do Teams: %s", exc)
        self._call_id = None
        self._joined = False
        return {"connector": self.name, "active": False, "detail": "Bot saiu da call."}

    def status(self) -> dict[str, Any]:
        return {
            "connector": self.name,
            "active": self._joined,
            "configured": not self._missing_credentials(),
            "call_id": self._call_id,
            "detail": _MEDIA_NOTICE if self._joined else "Bot do Teams ocioso.",
        }
