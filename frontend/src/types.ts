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

export interface FinalSummaryData {
  resumo_executivo?: string;
  decisoes?: string[];
  proximas_acoes?: { acao: string; responsavel?: string | null }[];
  riscos?: string[];
  oportunidades?: string[];
  perguntas_futuras?: string[];
  pendencias?: string[];
}

export interface SpeechProposal {
  text: string;
  kind: string;
}

// Eventos vindos do backend pelo WebSocket.
export type ServerEvent =
  | { type: "mode"; mode: Mode }
  | { type: "state"; state: AIState }
  | { type: "transcript"; speaker: string; text: string; ts: number }
  | { type: "summary"; window_minutes: number | null; data: SummaryData }
  | { type: "final_summary"; data: FinalSummaryData }
  | { type: "questions"; audience: string; data: { perguntas?: QuestionItem[] } }
  | { type: "insights"; data: InsightsData }
  | { type: "chat"; role: "assistant"; text: string }
  | { type: "intervention"; data: InsightsData; riscos?: unknown[]; contradicoes?: string[] }
  | { type: "speech_proposal"; text: string; kind: string }
  | { type: "speaking"; text: string }
  | { type: "speech_cancelled" }
  | { type: "saved"; kind: string }
  | { type: "error"; message: string };
