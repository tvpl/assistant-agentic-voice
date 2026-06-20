import { create } from "zustand";
import type {
  AIState,
  ChatLine,
  FinalSummaryData,
  InsightsData,
  Mode,
  QuestionItem,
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
  error: string | null;

  setConnected: (v: boolean) => void;
  applyEvent: (ev: ServerEvent) => void;
  pushChat: (line: ChatLine) => void;
  clearProposal: () => void;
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
  error: null,

  setConnected: (v) => set({ connected: v }),
  pushChat: (line) => set((s) => ({ chat: [...s.chat, line] })),
  clearProposal: () => set({ proposal: null }),

  applyEvent: (ev) =>
    set((s) => {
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
        case "error":
          return { error: ev.message };
        default:
          return {};
      }
    }),
}));
