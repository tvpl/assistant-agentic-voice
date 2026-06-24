import { beforeEach, describe, expect, it } from "vitest";
import { useStore } from "./store";
import type { ServerEvent } from "./types";

const apply = (ev: ServerEvent) => useStore.getState().applyEvent(ev);
const reset = () =>
  useStore.setState({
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
  });

describe("store.applyEvent", () => {
  beforeEach(reset);

  it("limita a transcrição a 300 linhas", () => {
    for (let i = 0; i < 310; i++) {
      apply({ type: "transcript", speaker: "Você", text: `l${i}`, ts: i });
    }
    const t = useStore.getState().transcript;
    expect(t).toHaveLength(300);
    expect(t[t.length - 1].text).toBe("l309");
  });

  it("chat streaming acumula deltas e chat_done finaliza", () => {
    apply({ type: "chat_delta", text: "Olá" });
    apply({ type: "chat_delta", text: ", tudo bem?" });
    expect(useStore.getState().streamingText).toBe("Olá, tudo bem?");
    apply({ type: "chat_done", text: "Olá, tudo bem?" });
    expect(useStore.getState().streamingText).toBeNull();
    const chat = useStore.getState().chat;
    expect(chat[chat.length - 1]).toEqual({ role: "assistant", text: "Olá, tudo bem?" });
  });

  it("transcript_partial mostra linha ao vivo e o final a substitui", () => {
    apply({ type: "transcript_partial", speaker: "Você", text: "olá pess" });
    expect(useStore.getState().partial?.text).toBe("olá pess");
    apply({ type: "transcript", speaker: "Você", text: "olá pessoal", ts: 1 });
    expect(useStore.getState().partial).toBeNull();
    expect(useStore.getState().transcript).toHaveLength(1);
  });

  it("transcript_history substitui a transcrição local", () => {
    apply({ type: "transcript", speaker: "Você", text: "antiga", ts: 1 });
    apply({
      type: "transcript_history",
      segments: [
        { speaker: "Você", text: "a", ts: 1 },
        { speaker: "Participantes", text: "b", ts: 2 },
      ],
    });
    const t = useStore.getState().transcript;
    expect(t).toHaveLength(2);
    expect(t[1].text).toBe("b");
  });

  it("insere resumos no topo e limita a 20", () => {
    for (let i = 0; i < 22; i++) {
      apply({ type: "summary", window_minutes: 5, data: { resumo: `r${i}` } });
    }
    const s = useStore.getState().summaries;
    expect(s).toHaveLength(20);
    expect(s[0].data.resumo).toBe("r21");
  });

  it("acumula histórico de sentimento até 30", () => {
    for (let i = 0; i < 35; i++) {
      apply({ type: "sentiment", data: { clima: "neutro", score: 0.5 } });
    }
    expect(useStore.getState().sentimentHistory).toHaveLength(30);
  });

  it("ciclo de proposta: speech_proposal define, speaking limpa", () => {
    apply({ type: "speech_proposal", text: "olá", kind: "comentar" });
    expect(useStore.getState().proposal?.text).toBe("olá");
    apply({ type: "speaking", text: "olá" });
    expect(useStore.getState().proposal).toBeNull();
  });

  it("extrai mensagem de intervenção", () => {
    apply({ type: "intervention", data: {}, contradicoes: ["A vs B"] });
    expect(useStore.getState().interventions[0]).toBe("A vs B");
  });

  it("capture reflete o estado do backend", () => {
    apply({ type: "capture", active: true });
    expect(useStore.getState().capturing).toBe(true);
    apply({ type: "capture", active: false });
    expect(useStore.getState().capturing).toBe(false);
  });

  it("busy/pendingKind seguem o estado e encerram ao voltar de processing", () => {
    useStore.getState().markPending("request_summary");
    expect(useStore.getState().busy).toBe(true);
    expect(useStore.getState().pendingKind).toBe("request_summary");
    apply({ type: "state", state: "processing" });
    expect(useStore.getState().busy).toBe(true);
    apply({ type: "state", state: "listening" });
    expect(useStore.getState().busy).toBe(false);
    expect(useStore.getState().pendingKind).toBeNull();
  });

  it("backendUrl e role têm setters (normalizando vazios)", () => {
    useStore.getState().setBackendUrl("  http://host:8000  ");
    expect(useStore.getState().backendUrl).toBe("http://host:8000");
    useStore.getState().setBackendUrl("");
    expect(useStore.getState().backendUrl).toBeNull();
    useStore.getState().setRole("backoffice");
    expect(useStore.getState().role).toBe("backoffice");
  });

  it("connector_status atualiza o detalhe do conector", () => {
    apply({ type: "connector_status", data: { connector: "teams_bot", detail: "Bot ocioso." } });
    expect(useStore.getState().connectorStatus).toBe("Bot ocioso.");
  });

  it("evento saved gera um toast", () => {
    apply({ type: "saved", kind: "question" });
    expect(useStore.getState().toast).toBe("Pergunta salva!");
  });

  it("erro encerra o indicador de carregamento", () => {
    useStore.getState().markPending("request_score");
    apply({ type: "error", message: "falhou" });
    expect(useStore.getState().busy).toBe(false);
    expect(useStore.getState().pendingKind).toBeNull();
  });

  it("erro é definido e limpo por sucesso ou clearError", () => {
    apply({ type: "error", message: "falhou" });
    expect(useStore.getState().error).toBe("falhou");
    // Um resultado bem-sucedido limpa o erro.
    apply({ type: "score", data: { nota_geral: 80 } });
    expect(useStore.getState().error).toBeNull();
    // clearError também limpa.
    apply({ type: "error", message: "de novo" });
    useStore.getState().clearError();
    expect(useStore.getState().error).toBeNull();
  });
});
