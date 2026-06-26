import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type {
  ActionItem,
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
export type Role = "client" | "backoffice";
export type Theme = "dark" | "light";

interface AppState {
  connected: boolean;
  connStatus: ConnStatus;
  mode: Mode;
  state: AIState;
  busy: boolean; // IA processando algo
  pendingKind: string | null; // qual ação do painel está aguardando resposta
  meetingId: number | null;
  transcript: TranscriptLine[];
  partial: { speaker: string; text: string } | null; // transcrição ao vivo
  summaries: { window: number | null; data: SummaryData }[];
  questions: QuestionItem[];
  insights: InsightsData | null;
  finalSummary: FinalSummaryData | null;
  chat: ChatLine[];
  streamingText: string | null; // resposta da IA sendo transmitida
  interventions: string[];
  proposal: SpeechProposal | null;
  sentiment: SentimentData | null;
  sentimentHistory: SentimentData[];
  score: ScoreData | null;
  coaching: CoachingData | null;
  actionItems: ActionItem[];
  capturing: boolean;
  error: string | null;
  toast: string | null;
  apiKey: string | null;
  consent: boolean;
  // URL do backend (vazio = mesma origem). Permite o painel apontar para um
  // agente remoto (uso backoffice/monitor).
  backendUrl: string | null;
  // Papel do painel: "client" participa localmente; "backoffice" só monitora.
  role: Role;
  theme: Theme;
  connectorStatus: string | null;

  setApiKey: (k: string | null) => void;
  setConsent: (v: boolean) => void;
  setBackendUrl: (u: string | null) => void;
  setRole: (r: Role) => void;
  setTheme: (t: Theme) => void;
  setConnected: (v: boolean) => void;
  setConnStatus: (s: ConnStatus) => void;
  setMeetingId: (id: number | null) => void;
  markPending: (kind: string) => void;
  applyEvent: (ev: ServerEvent) => void;
  pushChat: (line: ChatLine) => void;
  clearProposal: () => void;
  setError: (msg: string) => void;
  clearError: () => void;
  setToast: (msg: string) => void;
  clearToast: () => void;
}

const SAVED_LABEL: Record<string, string> = {
  question: "Pergunta salva!",
  insight: "Insight salvo!",
  decision: "Decisão salva!",
};

// Storage seguro: usa localStorage no browser e um fallback em memória em
// ambientes sem DOM (testes em node), evitando erros na hidratação.
const memoryMap: Record<string, string> = {};
const safeStorage =
  typeof localStorage !== "undefined"
    ? localStorage
    : {
        getItem: (k: string) => (k in memoryMap ? memoryMap[k] : null),
        setItem: (k: string, v: string) => {
          memoryMap[k] = v;
        },
        removeItem: (k: string) => {
          delete memoryMap[k];
        },
      };

export const useStore = create<AppState>()(
  persist(
    (set) => ({
  connected: false,
  connStatus: "connecting",
  mode: "copilot",
  state: "idle",
  busy: false,
  pendingKind: null,
  meetingId: null,
  transcript: [],
  partial: null,
  summaries: [],
  questions: [],
  insights: null,
  finalSummary: null,
  chat: [],
  streamingText: null,
  interventions: [],
  proposal: null,
  sentiment: null,
  sentimentHistory: [],
  score: null,
  coaching: null,
  actionItems: [],
  capturing: false,
  error: null,
  toast: null,
  apiKey: null,
  consent: false,
  backendUrl: null,
  role: "client",
  theme: "dark",
  connectorStatus: null,

  setApiKey: (k) => set({ apiKey: k || null }),
  setConsent: (v) => set({ consent: v }),
  setBackendUrl: (u) => set({ backendUrl: u?.trim() || null }),
  setRole: (r) => set({ role: r }),
  setTheme: (t) => set({ theme: t }),
  setConnected: (v) =>
    set({ connected: v, connStatus: v ? "connected" : "reconnecting" }),
  setConnStatus: (s) => set({ connStatus: s, connected: s === "connected" }),
  setMeetingId: (id) => set({ meetingId: id }),
  markPending: (kind) => set({ pendingKind: kind, busy: true }),
  pushChat: (line) => set((s) => ({ chat: [...s.chat, line] })),
  clearProposal: () => set({ proposal: null }),
  setError: (msg) => set({ error: msg }),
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
              // Um trecho final encerra a linha "ao vivo".
              partial: null,
              transcript: [
                ...s.transcript,
                { speaker: ev.speaker, text: ev.text, ts: ev.ts },
              ].slice(-300),
            };
          case "transcript_partial":
            return { partial: { speaker: ev.speaker, text: ev.text } };
          case "transcript_history":
            // Backend é a fonte de verdade da transcrição: substitui a local.
            return { transcript: ev.segments.slice(-300) };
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
          case "chat_delta":
            return { streamingText: (s.streamingText ?? "") + ev.text };
          case "chat_done":
            return {
              chat: [...s.chat, { role: "assistant", text: ev.text }],
              streamingText: null,
            };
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
          case "action_items":
            return { actionItems: ev.data.acoes ?? [] };
          case "capture":
            return { capturing: ev.active };
          case "connector_status":
            return { connectorStatus: ev.data?.detail ?? null };
          case "saved":
            return { toast: SAVED_LABEL[ev.kind] ?? "Salvo!" };
          case "budget_warning":
            return {
              error: `Custo da reunião atingiu US$ ${ev.cost_usd.toFixed(
                2
              )} (teto US$ ${ev.budget_usd.toFixed(2)}).`,
            };
          case "error":
            // Erro encerra qualquer indicador de carregamento pendente.
            return { error: ev.message, busy: false, pendingKind: null };
          default:
            return {};
        }
      })();
      return { ...ok, ...patch };
    }),
    }),
    {
      name: "meeting-session",
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      // Persiste apenas dados úteis de UI; transcrição vem do backend e
      // conexão/estado efêmero não devem ser restaurados.
      partialize: (s) => ({
        chat: s.chat,
        summaries: s.summaries,
        questions: s.questions,
        insights: s.insights,
        finalSummary: s.finalSummary,
        sentiment: s.sentiment,
        sentimentHistory: s.sentimentHistory,
        score: s.score,
        coaching: s.coaching,
        actionItems: s.actionItems,
        apiKey: s.apiKey,
        consent: s.consent,
        backendUrl: s.backendUrl,
        role: s.role,
        theme: s.theme,
      }),
    }
  )
);
