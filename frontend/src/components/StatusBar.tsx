import { useStore } from "../store";
import type { ConnStatus } from "../store";
import type { AIState } from "../types";

const STATE_LABEL: Record<AIState, string> = {
  idle: "Em espera",
  listening: "Escutando",
  processing: "Processando",
  speaking: "Falando",
  waiting: "Aguardando",
};

const STATE_COLOR: Record<AIState, string> = {
  idle: "bg-gray-500",
  listening: "bg-emerald-500",
  processing: "bg-amber-500",
  speaking: "bg-sky-500",
  waiting: "bg-purple-500",
};

const MODE_LABEL: Record<string, string> = {
  silent: "Silenciosa",
  copilot: "Copiloto",
  participant: "Participante",
  auto: "Auto-intervenção",
};

const CONN: Record<ConnStatus, { label: string; cls: string }> = {
  connecting: { label: "conectando…", cls: "bg-amber-900 text-amber-300" },
  connected: { label: "conectado", cls: "bg-emerald-900 text-emerald-300" },
  reconnecting: { label: "reconectando…", cls: "bg-amber-900 text-amber-300" },
  offline: { label: "offline", cls: "bg-red-900 text-red-300" },
};

export function StatusBar({
  aiName,
  model,
}: {
  aiName: string;
  model?: { provider: string; model: string } | null;
}) {
  const { connStatus, state, mode } = useStore((s) => ({
    connStatus: s.connStatus,
    state: s.state,
    mode: s.mode,
  }));
  const conn = CONN[connStatus];
  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-800 px-5 py-3">
      <div className="flex items-center gap-3">
        <span className="text-lg font-semibold">{aiName}</span>
        <span className="hidden text-xs text-gray-400 sm:inline">
          assistente agêntica de reuniões
        </span>
        {model && (
          <span
            className="max-w-[40vw] truncate rounded bg-gray-800 px-2 py-0.5 text-xs text-gray-300"
            title={`Provedor: ${model.provider}`}
          >
            {model.provider} · {model.model}
          </span>
        )}
      </div>
      <div className="flex items-center gap-3 text-sm">
        <span className="rounded bg-sky-950 px-2 py-0.5 text-xs text-sky-200">
          {MODE_LABEL[mode] ?? mode}
        </span>
        <span className="flex items-center gap-2" aria-live="polite">
          <span
            className={`h-2.5 w-2.5 rounded-full ${STATE_COLOR[state]} ${
              state === "processing" || state === "speaking" ? "animate-pulse" : ""
            }`}
          />
          <span className="text-gray-200">{STATE_LABEL[state]}</span>
        </span>
        <span className={`rounded px-2 py-0.5 text-xs ${conn.cls}`} role="status">
          {conn.label}
        </span>
      </div>
    </header>
  );
}
