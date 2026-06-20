import { create } from "zustand";
import type {
  AIState,
  ChatLine,
  InsightsData,
  Mode,
  QuestionItem,
  ServerEvent,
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
  finalSummary: Record<string, unknown> | null;
  chat: ChatLine[];
  error: string | null;

  setConnected: (v: boolean) => void;
  applyEvent: (ev: ServerEvent) => void;
  pushChat: (line: ChatLine) => void;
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
  error: null,

  setConnected: (v) => set({ connected: v }),
  pushChat: (line) => set((s) => ({ chat: [...s.chat, line] })),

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
        case "error":
          return { error: ev.message };
        default:
          return {};
      }
    }),
}));
