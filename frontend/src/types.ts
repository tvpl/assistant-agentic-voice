export type Mode = "silent" | "copilot" | "participant" | "auto";
export type AIState = "idle" | "listening" | "processing" | "speaking" | "waiting";

export interface TranscriptLine {
  speaker: string;
  text: string;
  ts: number;
}

export interface SummaryData {
  temas?: string[];
  decisoes?: string[];
  duvidas?: string[];
  proximos_passos?: string[];
  resumo?: string;
}

export interface QuestionItem {
  pergunta: string;
  motivo?: string;
}

export interface InsightsData {
  riscos?: { item: string; severidade?: string }[];
  contradicoes?: string[];
  oportunidades?: string[];
  informacoes_faltantes?: string[];
}

export interface ChatLine {
  role: "user" | "assistant";
  text: string;
}

// Eventos vindos do backend pelo WebSocket.
export type ServerEvent =
  | { type: "mode"; mode: Mode }
  | { type: "state"; state: AIState }
  | { type: "transcript"; speaker: string; text: string; ts: number }
  | { type: "summary"; window_minutes: number | null; data: SummaryData }
  | { type: "final_summary"; data: Record<string, unknown> }
  | { type: "questions"; audience: string; data: { perguntas?: QuestionItem[] } }
  | { type: "insights"; data: InsightsData }
  | { type: "chat"; role: "assistant"; text: string }
  | { type: "saved"; kind: string }
  | { type: "error"; message: string };
