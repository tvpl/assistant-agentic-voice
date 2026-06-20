"""Motor agêntico: estado da reunião + orquestração das ferramentas."""
from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable

from ..config import Persona, Settings
from ..llm import build_provider
from ..llm.base import LLMProvider, Message
from ..modes import AIState, Mode
from . import tools
from .prompts import build_system_prompt

Emit = Callable[[dict[str, Any]], Awaitable[None]]


@dataclass
class TranscriptSegment:
    speaker: str          # "Você" | "Participantes"
    text: str
    ts: float = field(default_factory=time.time)


class MeetingEngine:
    """Mantém o contexto da reunião e expõe as capacidades da IA."""

    def __init__(self, persona: Persona, settings: Settings, emit: Emit) -> None:
        self.persona = persona
        self.settings = settings
        self.emit = emit
        self._llm: LLMProvider | None = None
        self.system = build_system_prompt(persona)

        self.transcript: list[TranscriptSegment] = []
        self.mode = Mode(persona.behavior.default_mode)
        self.state = AIState.IDLE
        self._summary_task: asyncio.Task | None = None

    @property
    def llm(self) -> LLMProvider:
        """Constrói o provedor sob demanda (permite subir sem API key)."""
        if self._llm is None:
            self._llm = build_provider(self.persona, self.settings)
        return self._llm

    # --- estado -----------------------------------------------------------
    async def set_state(self, state: AIState) -> None:
        self.state = state
        await self.emit({"type": "state", "state": state.value})

    async def set_mode(self, mode: Mode) -> None:
        self.mode = mode
        await self.emit({"type": "mode", "mode": mode.value})

    # --- transcrição ------------------------------------------------------
    async def add_segment(self, speaker: str, text: str) -> None:
        text = text.strip()
        if not text:
            return
        seg = TranscriptSegment(speaker=speaker, text=text)
        self.transcript.append(seg)
        await self.emit(
            {"type": "transcript", "speaker": speaker, "text": text, "ts": seg.ts}
        )

    def _transcript_text(self, last_minutes: float | None = None) -> str:
        segs = self.transcript
        if last_minutes is not None:
            cutoff = time.time() - last_minutes * 60
            segs = [s for s in segs if s.ts >= cutoff]
        return "\n".join(f"{s.speaker}: {s.text}" for s in segs)

    def has_content(self, last_minutes: float | None = None) -> bool:
        return bool(self._transcript_text(last_minutes).strip())

    # --- capacidades ------------------------------------------------------
    async def make_summary(self, last_minutes: float | None = None) -> None:
        text = self._transcript_text(last_minutes)
        if not text.strip():
            return
        label = (
            f"trecho dos últimos {int(last_minutes)} minutos"
            if last_minutes
            else "trecho"
        )
        await self.set_state(AIState.PROCESSING)
        data = await tools.summarize(self.llm, self.system, text, label)
        await self.emit({"type": "summary", "window_minutes": last_minutes, "data": data})
        await self.set_state(AIState.LISTENING)

    async def make_questions(self, audience: str = "apresentador") -> None:
        text = self._transcript_text()
        if not text.strip():
            return
        await self.set_state(AIState.PROCESSING)
        data = await tools.generate_questions(self.llm, self.system, text, audience)
        await self.emit({"type": "questions", "audience": audience, "data": data})
        await self.set_state(AIState.LISTENING)

    async def make_risks(self) -> None:
        text = self._transcript_text()
        if not text.strip():
            return
        await self.set_state(AIState.PROCESSING)
        data = await tools.identify_risks(self.llm, self.system, text)
        await self.emit({"type": "insights", "data": data})
        await self.set_state(AIState.LISTENING)

    async def make_final_summary(self) -> None:
        text = self._transcript_text()
        if not text.strip():
            return
        await self.set_state(AIState.PROCESSING)
        data = await tools.final_summary(self.llm, self.system, text)
        await self.emit({"type": "final_summary", "data": data})
        await self.set_state(AIState.LISTENING)

    async def chat(self, user_message: str) -> str:
        """Conversa direta usuário↔IA no painel (com o contexto da reunião)."""
        await self.set_state(AIState.PROCESSING)
        context = self._transcript_text(last_minutes=15)
        prompt = (
            f"Contexto recente da reunião:\n\"\"\"\n{context}\n\"\"\"\n\n"
            f"Mensagem do usuário (privada): {user_message}"
        )
        resp = await self.llm.complete(
            self.system, [Message(role="user", content=prompt)]
        )
        await self.emit({"type": "chat", "role": "assistant", "text": resp.text})
        await self.set_state(AIState.LISTENING)
        return resp.text

    # --- resumo rotativo --------------------------------------------------
    async def start_rolling_summary(self) -> None:
        if self._summary_task and not self._summary_task.done():
            return
        self._summary_task = asyncio.create_task(self._rolling_loop())

    async def stop_rolling_summary(self) -> None:
        if self._summary_task:
            self._summary_task.cancel()
            self._summary_task = None

    async def _rolling_loop(self) -> None:
        interval = max(1, self.persona.behavior.summary_interval_minutes)
        try:
            while True:
                await asyncio.sleep(interval * 60)
                if self.has_content(last_minutes=interval):
                    await self.make_summary(last_minutes=interval)
                    # No modo copiloto/auto, também levanta riscos automaticamente.
                    if self.mode in (Mode.COPILOT, Mode.AUTO):
                        await self.make_risks()
        except asyncio.CancelledError:
            pass
