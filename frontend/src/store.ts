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

interface AppState {
  connected: boolean;
  mode: Mode;
  state: AIState;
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

  setConnected: (v: boolean) => void;
  applyEvent: (ev: ServerEvent) => void;
  pushChat: (line: ChatLine) => void;
  clearProposal: () => void;
  clearError: () => void;
}

export const useStore = create<AppState>((set) => ({
  connected: false,
  mode: "copilot",
  state: "idle",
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

  setConnected: (v) => set({ connected: v }),
  pushChat: (line) => set((s) => ({ chat: [...s.chat, line] })),
  clearProposal: () => set({ proposal: null }),
  clearError: () => set({ error: null }),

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
          case "state":
            return { state: ev.state };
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
          case "error":
            return { error: ev.message };
          default:
            return {};
        }
      })();
      return { ...ok, ...patch };
    }),
}));
