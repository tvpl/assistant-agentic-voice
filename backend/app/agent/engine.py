"""Motor agêntico: estado da reunião + orquestração das ferramentas."""
from __future__ import annotations

import asyncio
import re
import time
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable

from ..config import Persona, Settings
from ..llm import build_provider
from ..llm.base import LLMProvider, Message
from ..logging_config import get_logger
from ..memory.store import MemoryStore
from ..modes import AIState, Mode
from . import tools
from .prompts import build_system_prompt

Emit = Callable[[dict[str, Any]], Awaitable[None]]

logger = get_logger("engine")


@dataclass
class TranscriptSegment:
    speaker: str          # "Você" | "Participantes"
    text: str
    ts: float = field(default_factory=time.time)


class MeetingEngine:
    """Mantém o contexto da reunião e expõe as capacidades da IA."""

    def __init__(
        self,
        persona: Persona,
        settings: Settings,
        emit: Emit,
        memory: MemoryStore | None = None,
    ) -> None:
        self.persona = persona
        self.settings = settings
        self.emit = emit
        self.memory = memory
        self._llm: LLMProvider | None = None
        self._tts = None  # PiperTTS, criado sob demanda
        self.system = build_system_prompt(persona)

        self.transcript: list[TranscriptSegment] = []
        self.mode = Mode(persona.behavior.default_mode)
        self.state = AIState.IDLE
        self.meeting_id: int | None = None
        self.pending_speech: dict[str, str] | None = None
        self._summary_task: asyncio.Task | None = None
        self._capture = None  # AudioCapture, p/ gate de eco durante a fala da IA
        self._budget_warned = False
        self.action_items: list[dict[str, Any]] = []
        self._seen_actions: set[str] = set()
        # Serializa operações que mudam o estado da IA (evita corrida entre o
        # resumo rotativo e pedidos manuais do painel).
        self._lock = asyncio.Lock()

    @property
    def llm(self) -> LLMProvider:
        """Constrói o provedor sob demanda (permite subir sem API key)."""
        if self._llm is None:
            self._llm = build_provider(self.persona, self.settings)
        return self._llm

    def rebuild_provider(
        self, persona: Persona | None = None, settings: Settings | None = None
    ) -> None:
        """Aplica nova config ao vivo: o LLM/TTS são reconstruídos sob demanda.

        Não instancia o provedor aqui (pode faltar API key) — apenas zera o cache
        para que o próximo uso o recrie já com a configuração atualizada.
        """
        if persona is not None:
            self.persona = persona
            self.system = build_system_prompt(persona)
        if settings is not None:
            self.settings = settings
        self._llm = None
        self._tts = None

    def usage_metrics(self) -> dict[str, Any]:
        """Métricas de uso do LLM (tokens/latência). Zeradas se ainda não usado."""
        if self._llm is None:
            return {
                "provider": self.persona.model.provider,
                "model": self.persona.model.name,
                "calls": 0,
                "input_tokens": 0,
                "output_tokens": 0,
                "total_tokens": 0,
                "avg_latency_s": 0.0,
                "cost_usd": 0.0,
            }
        return self._llm.metrics()

    # --- estado -----------------------------------------------------------
    async def set_state(self, state: AIState) -> None:
        self.state = state
        await self.emit({"type": "state", "state": state.value})
        if state == AIState.LISTENING:
            await self._check_budget()

    async def _check_budget(self) -> None:
        """Emite um alerta único quando o custo da reunião excede o teto."""
        budget = self.settings.max_cost_usd_per_meeting
        if budget <= 0 or self._budget_warned or self._llm is None:
            return
        cost = self._llm.metrics().get("cost_usd", 0.0)
        if cost >= budget:
            self._budget_warned = True
            logger.warning("Custo da reunião excedeu o teto: $%.4f >= $%.4f", cost, budget)
            await self.emit(
                {"type": "budget_warning", "cost_usd": cost, "budget_usd": budget}
            )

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
        if self.memory:
            self.memory.add_segment(self.meeting_id, speaker, text, seg.ts)
        await self.emit(
            {"type": "transcript", "speaker": speaker, "text": text, "ts": seg.ts}
        )

    async def on_transcription(self, speaker: str, text: str, is_final: bool = True) -> None:
        """Callback da captura: parcial (interino) ou final (persistido)."""
        if is_final:
            await self.add_segment(speaker, text)
        else:
            t = text.strip()
            if t:
                await self.emit({"type": "transcript_partial", "speaker": speaker, "text": t})

    def load_transcript(self, segments: list[dict[str, Any]]) -> None:
        """Recarrega a transcrição persistida (ao retomar uma reunião)."""
        self.transcript = [
            TranscriptSegment(speaker=s["speaker"], text=s["text"], ts=s["ts"])
            for s in segments
        ]

    def reset_for_new_meeting(self) -> None:
        """Limpa o estado volátil ao iniciar uma nova reunião."""
        self.transcript = []
        self.action_items = []
        self._seen_actions = set()
        self._budget_warned = False
        self.pending_speech = None

    def _transcript_text(self, last_minutes: float | None = None) -> str:
        segs = self.transcript
        if last_minutes is not None:
            cutoff = time.time() - last_minutes * 60
            segs = [s for s in segs if s.ts >= cutoff]
        return "\n".join(f"{s.speaker}: {s.text}" for s in segs)

    def has_content(self, last_minutes: float | None = None) -> bool:
        return bool(self._transcript_text(last_minutes).strip())

    # --- memória ----------------------------------------------------------
    def retrieve_context(self, query: str, k: int = 4) -> str:
        """Recupera trechos relevantes da base de conhecimento / reuniões passadas."""
        if not self.memory:
            return ""
        hits = self.memory.search(query, k)
        if not hits:
            return ""
        return "\n".join(f"- {h}" for h in hits)

    def _augment_system(self, query: str) -> str:
        ctx = self.retrieve_context(query)
        if not ctx:
            return self.system
        return (
            self.system
            + "\n\n## Memória relevante (base de conhecimento / reuniões anteriores)\n"
            + ctx
        )

    def _save(self, kind: str, payload: dict[str, Any]) -> None:
        if self.memory:
            self.memory.save_note(self.meeting_id, kind, payload)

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
        async with self._lock:
            await self.set_state(AIState.PROCESSING)
            data = await tools.summarize(self.llm, self._augment_system(text), text, label)
            self._save("summary", data)
            await self.emit({"type": "summary", "window_minutes": last_minutes, "data": data})
            await self.set_state(AIState.LISTENING)

    async def make_questions(self, audience: str = "apresentador") -> None:
        text = self._transcript_text()
        if not text.strip():
            return
        async with self._lock:
            await self.set_state(AIState.PROCESSING)
            data = await tools.generate_questions(
                self.llm, self._augment_system(text), text, audience
            )
            self._save("question", data)
            await self.emit({"type": "questions", "audience": audience, "data": data})
            await self.set_state(AIState.LISTENING)

    async def make_risks(self) -> None:
        text = self._transcript_text()
        if not text.strip():
            return
        async with self._lock:
            await self.set_state(AIState.PROCESSING)
            data = await tools.identify_risks(self.llm, self.system, text)
            # Citação: liga cada risco ao trecho da transcrição que o originou.
            for r in data.get("riscos") or []:
                if isinstance(r, dict) and r.get("ts") is None:
                    r["ts"] = self._best_segment_ts(r.get("item", ""))
            self._save("insight", data)
            await self.emit({"type": "insights", "data": data})
            await self.set_state(AIState.LISTENING)

    def _best_segment_ts(self, text: str) -> float | None:
        """Acha o timestamp do trecho da transcrição com mais palavras em comum."""
        words = set(re.findall(r"\w+", (text or "").lower()))
        if not words:
            return None
        best, best_ts = 0, None
        for s in self.transcript:
            overlap = len(words & set(re.findall(r"\w+", s.text.lower())))
            if overlap > best:
                best, best_ts = overlap, s.ts
        return best_ts

    async def make_action_items(self) -> None:
        """Extrai action items, deduplica e emite a lista acumulada da reunião."""
        text = self._transcript_text()
        if not text.strip():
            return
        async with self._lock:
            await self.set_state(AIState.PROCESSING)
            data = await tools.extract_action_items(self.llm, self.system, text)
            added = False
            for a in data.get("acoes") or []:
                key = (a.get("acao") or "").strip().lower()
                if key and key not in self._seen_actions:
                    self._seen_actions.add(key)
                    self.action_items.append(a)
                    added = True
            if added:
                self._save("action_items", {"acoes": self.action_items})
                await self.emit(
                    {"type": "action_items", "data": {"acoes": self.action_items}}
                )
            await self.set_state(AIState.LISTENING)

    async def make_final_summary(self) -> None:
        text = self._transcript_text()
        if not text.strip():
            return
        async with self._lock:
            await self.set_state(AIState.PROCESSING)
            data = await tools.final_summary(self.llm, self.system, text)
            # Anexa o score de qualidade à ata.
            try:
                data["score"] = await tools.meeting_score(self.llm, self.system, text)
            except Exception as exc:
                logger.warning("Falha ao calcular score para a ata: %s", exc)
            self._save("final", data)
            # Indexa a ata na memória de longo prazo para consultas futuras.
            if self.memory and isinstance(data.get("resumo_executivo"), str):
                self.memory.add_documents([data["resumo_executivo"]], source="ata")
            await self.emit({"type": "final_summary", "data": data})
            await self.set_state(AIState.LISTENING)

    # --- análise avançada (Fase 4) ---------------------------------------
    async def analyze_sentiment(self) -> dict[str, Any]:
        window = self.persona.behavior.sentiment_window_minutes
        text = self._transcript_text(last_minutes=window)
        if not text.strip():
            return {}
        async with self._lock:
            await self.set_state(AIState.PROCESSING)
            data = await tools.analyze_sentiment(self.llm, self.system, text)
            self._save("sentiment", data)
            await self.emit({"type": "sentiment", "data": data})
            await self.set_state(AIState.LISTENING)
        return data

    async def make_score(self) -> dict[str, Any]:
        text = self._transcript_text()
        if not text.strip():
            return {}
        async with self._lock:
            await self.set_state(AIState.PROCESSING)
            data = await tools.meeting_score(self.llm, self.system, text)
            self._save("score", data)
            await self.emit({"type": "score", "data": data})
            await self.set_state(AIState.LISTENING)
        return data

    async def make_coaching(self) -> None:
        text = self._transcript_text()
        if not text.strip():
            return
        async with self._lock:
            await self.set_state(AIState.PROCESSING)
            data = await tools.coaching_feedback(self.llm, self.system, text)
            self._save("coaching", data)
            await self.emit({"type": "coaching", "data": data})
            await self.set_state(AIState.LISTENING)

    async def chat_stream(self, user_message: str) -> str:
        """Como `chat`, mas emite a resposta em deltas (chat_delta + chat_done)."""
        async with self._lock:
            await self.set_state(AIState.PROCESSING)
            context = self._transcript_text(
                last_minutes=self.persona.behavior.chat_context_minutes
            )
            prompt = (
                f"Contexto recente da reunião:\n\"\"\"\n{context}\n\"\"\"\n\n"
                f"Mensagem do usuário (privada): {user_message}"
            )
            parts: list[str] = []
            async for delta in self.llm.stream(
                self._augment_system(user_message),
                [Message(role="user", content=prompt)],
            ):
                parts.append(delta)
                await self.emit({"type": "chat_delta", "text": delta})
            text = "".join(parts)
            await self.emit({"type": "chat_done", "text": text})
            await self.set_state(AIState.LISTENING)
        return text

    # --- loop agêntico (tool-calling) ------------------------------------
    async def agent_turn(self) -> None:
        """Deixa o modelo decidir quais análises rodar e as executa."""
        text = self._transcript_text()
        if not text.strip():
            return
        prompt = (
            "Você é o agente da reunião. Decida quais análises são úteis AGORA e "
            "chame as ferramentas necessárias (pode chamar mais de uma).\n\n"
            f"Transcrição:\n{text}"
        )
        resp = await self.llm.complete(
            self.system, [Message(role="user", content=prompt)], tools=tools.tool_specs()
        )
        names = [c.name for c in resp.tool_calls] or ["summarize"]
        for name in names:
            await self._run_named_tool(name)

    async def _run_named_tool(self, name: str) -> None:
        mapping = {
            "summarize": self.make_summary,
            "identify_risks": self.make_risks,
            "generate_questions": self.make_questions,
            "extract_action_items": self.make_action_items,
        }
        fn = mapping.get(name)
        if fn:
            await fn()

    async def chat(self, user_message: str) -> str:
        """Conversa direta usuário↔IA no painel (com o contexto da reunião)."""
        async with self._lock:
            await self.set_state(AIState.PROCESSING)
            context = self._transcript_text(
                last_minutes=self.persona.behavior.chat_context_minutes
            )
            prompt = (
                f"Contexto recente da reunião:\n\"\"\"\n{context}\n\"\"\"\n\n"
                f"Mensagem do usuário (privada): {user_message}"
            )
            resp = await self.llm.complete(
                self._augment_system(user_message),
                [Message(role="user", content=prompt)],
            )
            await self.emit({"type": "chat", "role": "assistant", "text": resp.text})
            await self.set_state(AIState.LISTENING)
        return resp.text

    # --- auto-intervenção (texto) ----------------------------------------
    async def check_intervention(self) -> None:
        """No modo AUTO, avalia o trecho e emite um alerta proativo se relevante."""
        text = self._transcript_text(last_minutes=self.persona.behavior.summary_interval_minutes)
        if not text.strip():
            return
        async with self._lock:
            data = await tools.identify_risks(self.llm, self.system, text)
            riscos = data.get("riscos") or []
            graves = [r for r in riscos if str(r.get("severidade", "")).lower() == "alta"]
            contras = data.get("contradicoes") or []
            oportun = data.get("oportunidades") or []
            faltantes = data.get("informacoes_faltantes") or []
            # Limiar: quanto maior o threshold, mais cauteloso (intervém só em coisas graves).
            thr = self.persona.behavior.intervention_threshold

            triggers = [t.lower() for t in self.persona.behavior.intervention_triggers]

            def fires(*needles: str) -> bool:
                return any(n in t for t in triggers for n in needles)

            if not triggers:
                # Sem gatilhos configurados: comportamento padrão (riscos/contradições).
                should = bool(graves) or (bool(contras) and thr < 0.8)
            else:
                should = (
                    (fires("risco") and bool(graves))
                    or (fires("contrad") and bool(contras) and thr < 0.8)
                    or (fires("oportunidad") and bool(oportun))
                    or (fires("inform", "faltant") and bool(faltantes))
                )
            if should:
                await self.emit(
                    {
                        "type": "intervention",
                        "riscos": graves,
                        "contradicoes": contras,
                        "data": data,
                    }
                )
                self._save("intervention", data)

    # --- participante por voz (só com autorização) ------------------------
    KIND_INSTRUCTION = {
        "responder": "responda à última coisa dita pelos participantes",
        "perguntar": "faça UMA pergunta relevante e perspicaz para aprofundar a discussão",
        "comentar": "faça um comentário breve agregando um ponto positivo ou um alerta",
    }

    async def propose_speech(self, kind: str = "comentar") -> str:
        """Redige uma fala curta para a reunião. NÃO fala — apenas propõe."""
        async with self._lock:
            await self.set_state(AIState.PROCESSING)
            context = self._transcript_text(last_minutes=10)
            instr = self.KIND_INSTRUCTION.get(kind, self.KIND_INSTRUCTION["comentar"])
            prompt = (
                f"Contexto recente da reunião:\n\"\"\"\n{context}\n\"\"\"\n\n"
                f"Como participante da reunião, {instr}. "
                "Escreva em 1ª pessoa, no máximo 2 frases, em tom natural de fala "
                "(será sintetizado em voz). Responda apenas com a fala, sem aspas."
            )
            resp = await self.llm.complete(
                self._augment_system(context), [Message(role="user", content=prompt)]
            )
            text = resp.text.strip()
            self.pending_speech = {"text": text, "kind": kind}
            await self.emit({"type": "speech_proposal", "text": text, "kind": kind})
            await self.set_state(AIState.LISTENING)
        return text

    async def authorize_speech(self, text: str | None = None) -> None:
        """Sintetiza e fala na reunião o texto autorizado (editável pelo usuário)."""
        say = (text or (self.pending_speech or {}).get("text") or "").strip()
        self.pending_speech = None
        if not say:
            return
        async with self._lock:
            await self.set_state(AIState.SPEAKING)
            await self.emit({"type": "speaking", "text": say})
            # Gate de eco: silencia o microfone enquanto a IA fala.
            if self._capture is not None:
                self._capture.mute_mic()
            try:
                await asyncio.get_running_loop().run_in_executor(None, self._speak_sync, say)
            except Exception as exc:
                logger.exception("Falha na síntese de voz (TTS)")
                await self.emit({"type": "error", "message": f"Falha na fala (TTS): {exc}"})
            finally:
                if self._capture is not None:
                    self._capture.unmute_mic()
            # Registra a fala da IA também na transcrição.
            await self.add_segment(self.persona.name, say)
            await self.set_state(AIState.LISTENING)

    async def cancel_speech(self) -> None:
        self.pending_speech = None
        await self.emit({"type": "speech_cancelled"})

    def _speak_sync(self, text: str) -> None:
        if self._tts is None:
            from ..tts.piper_tts import PiperTTS

            self._tts = PiperTTS(
                model_path=self.settings.tts_model_path,
                output_device=self.settings.tts_output_device,
                fallback_dir=self.settings.data_dir,
            )
        self._tts.speak(text)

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
                if not self.has_content(last_minutes=interval):
                    continue
                try:
                    await self.make_summary(last_minutes=interval)
                    # No modo copiloto/auto, também levanta riscos e atualiza o clima.
                    if self.mode in (Mode.COPILOT, Mode.AUTO):
                        await self.make_risks()
                        await self.analyze_sentiment()
                        await self.make_action_items()
                    # No modo auto, avalia se deve emitir um alerta proativo.
                    if self.mode == Mode.AUTO:
                        await self.check_intervention()
                except Exception:
                    logger.exception("Erro no ciclo de resumo rotativo")
        except asyncio.CancelledError:
            pass
