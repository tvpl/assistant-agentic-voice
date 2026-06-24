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
  riscos?: { item: string; severidade?: string; ts?: number | null }[];
  contradicoes?: string[];
  oportunidades?: string[];
  informacoes_faltantes?: string[];
}

export interface ActionItem {
  acao: string;
  responsavel?: string | null;
  prazo?: string | null;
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

export interface SentimentData {
  clima?: string;
  score?: number;
  resumo?: string;
  por_falante?: { falante: string; clima: string }[];
  tensoes?: string[];
}

export interface ScoreData {
  nota_geral?: number;
  dimensoes?: Record<string, number>;
  justificativa?: string;
  melhorias?: string[];
}

export interface CoachingData {
  apresentacao?: {
    ritmo?: string;
    clareza?: string;
    pontos_fortes?: string[];
    a_melhorar?: string[];
  };
  participantes?: { nome: string; observacao: string }[];
}

export interface DashboardData {
  meetings: { id: number; started_at: number; title: string | null }[];
  avg_score: number | null;
  scores: number[];
  sentiment_trend: { score: number; clima: string; ts: number }[];
  decisions: string[];
  recurring_themes: { tema: string; count: number }[];
  llm?: {
    calls: number;
    total_tokens: number;
    cost_usd: number;
    avg_latency_s: number;
  };
}

// Eventos vindos do backend pelo WebSocket.
export type ServerEvent =
  | { type: "mode"; mode: Mode }
  | { type: "state"; state: AIState }
  | { type: "transcript"; speaker: string; text: string; ts: number }
  | { type: "transcript_partial"; speaker: string; text: string }
  | { type: "transcript_history"; segments: TranscriptLine[] }
  | { type: "summary"; window_minutes: number | null; data: SummaryData }
  | { type: "final_summary"; data: FinalSummaryData }
  | { type: "questions"; audience: string; data: { perguntas?: QuestionItem[] } }
  | { type: "insights"; data: InsightsData }
  | { type: "chat"; role: "assistant"; text: string }
  | { type: "chat_delta"; text: string }
  | { type: "chat_done"; text: string }
  | { type: "intervention"; data: InsightsData; riscos?: unknown[]; contradicoes?: string[] }
  | { type: "speech_proposal"; text: string; kind: string }
  | { type: "speaking"; text: string }
  | { type: "speech_cancelled" }
  | { type: "sentiment"; data: SentimentData }
  | { type: "score"; data: ScoreData }
  | { type: "coaching"; data: CoachingData }
  | { type: "action_items"; data: { acoes: ActionItem[] } }
  | { type: "capture"; active: boolean }
  | { type: "connector_status"; data: { connector?: string; active?: boolean; detail?: string } }
  | { type: "saved"; kind: string }
  | { type: "budget_warning"; cost_usd: number; budget_usd: number }
  | { type: "error"; message: string };
