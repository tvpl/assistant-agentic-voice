import { create } from "zustand";
import type {
  AIState,
  ChatLine,
  CoachingData,
  FinalSummaryData,
  InsightsData,
  Mode,
  QuestionItem,
  ScoreData,
  SentimentData,
  ServerEvent,
  SpeechProposal,
  SummaryData,
  TranscriptLine,
} from "./types";

export type ConnStatus = "connecting" | "connected" | "reconnecting" | "offline";

interface AppState {
  connected: boolean;
  connStatus: ConnStatus;
  mode: Mode;
  state: AIState;
  busy: boolean; // IA processando algo
  pendingKind: string | null; // qual ação do painel está aguardando resposta
  meetingId: number | null;
  transcript: TranscriptLine[];
  summaries: { window: number | null; data: SummaryData }[];
  questions: QuestionItem[];
  insights: InsightsData | null;
  finalSummary: FinalSummaryData | null;
  chat: ChatLine[];
  interventions: string[];
  proposal: SpeechProposal | null;
  sentiment: SentimentData | null;
  sentimentHistory: SentimentData[];
  score: ScoreData | null;
  coaching: CoachingData | null;
  capturing: boolean;
  error: string | null;
  toast: string | null;

  setConnected: (v: boolean) => void;
  setConnStatus: (s: ConnStatus) => void;
  setMeetingId: (id: number | null) => void;
  markPending: (kind: string) => void;
  applyEvent: (ev: ServerEvent) => void;
  pushChat: (line: ChatLine) => void;
  clearProposal: () => void;
  clearError: () => void;
  setToast: (msg: string) => void;
  clearToast: () => void;
}

const SAVED_LABEL: Record<string, string> = {
  question: "Pergunta salva!",
  insight: "Insight salvo!",
  decision: "Decisão salva!",
};

export const useStore = create<AppState>((set) => ({
  connected: false,
  connStatus: "connecting",
  mode: "copilot",
  state: "idle",
  busy: false,
  pendingKind: null,
  meetingId: null,
  transcript: [],
  summaries: [],
  questions: [],
  insights: null,
  finalSummary: null,
  chat: [],
  interventions: [],
  proposal: null,
  sentiment: null,
  sentimentHistory: [],
  score: null,
  coaching: null,
  capturing: false,
  error: null,
  toast: null,

  setConnected: (v) =>
    set({ connected: v, connStatus: v ? "connected" : "reconnecting" }),
  setConnStatus: (s) => set({ connStatus: s, connected: s === "connected" }),
  setMeetingId: (id) => set({ meetingId: id }),
  markPending: (kind) => set({ pendingKind: kind, busy: true }),
  pushChat: (line) => set((s) => ({ chat: [...s.chat, line] })),
  clearProposal: () => set({ proposal: null }),
  clearError: () => set({ error: null }),
  setToast: (msg) => set({ toast: msg }),
  clearToast: () => set({ toast: null }),

  applyEvent: (ev) =>
    set((s) => {
      // Um resultado bem-sucedido limpa o último erro exibido.
      const ok = !["error", "mode", "state", "transcript"].includes(ev.type)
        ? { error: null }
        : {};
      const patch = ((): Partial<AppState> => {
        switch (ev.type) {
          case "mode":
            return { mode: ev.mode };
          case "state": {
            const busy = ev.state === "processing";
            return {
              state: ev.state,
              busy,
              // Ao voltar de "processing", encerra o indicador da ação pendente.
              pendingKind: busy ? s.pendingKind : null,
            };
          }
          case "transcript":
            return {
              transcript: [
                ...s.transcript,
                { speaker: ev.speaker, text: ev.text, ts: ev.ts },
              ].slice(-300),
            };
          case "summary":
            return {
              summaries: [
                { window: ev.window_minutes, data: ev.data },
                ...s.summaries,
              ].slice(0, 20),
            };
          case "questions":
            return { questions: ev.data.perguntas ?? [] };
          case "insights":
            return { insights: ev.data };
          case "final_summary":
            return { finalSummary: ev.data };
          case "chat":
            return { chat: [...s.chat, { role: "assistant", text: ev.text }] };
          case "intervention": {
            const msg =
              (ev.contradicoes && ev.contradicoes[0]) ||
              ev.data?.riscos?.[0]?.item ||
              "Ponto de atenção detectado.";
            return { interventions: [msg, ...s.interventions].slice(0, 10) };
          }
          case "speech_proposal":
            return { proposal: { text: ev.text, kind: ev.kind } };
          case "speech_cancelled":
            return { proposal: null };
          case "speaking":
            return { proposal: null };
          case "sentiment":
            return {
              sentiment: ev.data,
              sentimentHistory: [...s.sentimentHistory, ev.data].slice(-30),
            };
          case "score":
            return { score: ev.data };
          case "coaching":
            return { coaching: ev.data };
          case "capture":
            return { capturing: ev.active };
          case "saved":
            return { toast: SAVED_LABEL[ev.kind] ?? "Salvo!" };
          case "error":
            // Erro encerra qualquer indicador de carregamento pendente.
            return { error: ev.message, busy: false, pendingKind: null };
          default:
            return {};
        }
      })();
      return { ...ok, ...patch };
    }),
}));
