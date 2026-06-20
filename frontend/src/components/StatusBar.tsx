import { useStore } from "../store";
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

export function StatusBar({
  aiName,
  model,
}: {
  aiName: string;
  model?: { provider: string; model: string } | null;
}) {
  const { connected, state, mode } = useStore((s) => ({
    connected: s.connected,
    state: s.state,
    mode: s.mode,
  }));
  return (
    <header className="flex items-center justify-between border-b border-gray-800 px-5 py-3">
      <div className="flex items-center gap-3">
        <span className="text-lg font-semibold">{aiName}</span>
        <span className="hidden text-xs text-gray-400 sm:inline">
          assistente agêntica de reuniões
        </span>
        {model && (
          <span
            className="rounded bg-gray-800 px-2 py-0.5 text-xs text-gray-300"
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
        <span className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${STATE_COLOR[state]}`} />
          {STATE_LABEL[state]}
        </span>
        <span
          className={`rounded px-2 py-0.5 text-xs ${
            connected ? "bg-emerald-900 text-emerald-300" : "bg-red-900 text-red-300"
          }`}
        >
          {connected ? "conectado" : "desconectado"}
        </span>
      </div>
    </header>
  );
}
