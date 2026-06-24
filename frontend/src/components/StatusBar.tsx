import { Headphones, Moon, Radio, Sun } from "lucide-react";
import { useStore } from "../store";
import type { ConnStatus, Role } from "../store";
import type { AIState } from "../types";
import { cx } from "./ui";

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
  connecting: { label: "conectando…", cls: "bg-amber-500/15 text-amber-300" },
  connected: { label: "conectado", cls: "bg-emerald-500/15 text-emerald-300" },
  reconnecting: { label: "reconectando…", cls: "bg-amber-500/15 text-amber-300" },
  offline: { label: "offline", cls: "bg-red-500/15 text-red-300" },
};

const ROLES: { id: Role; label: string; icon: typeof Radio }[] = [
  { id: "client", label: "Cliente", icon: Radio },
  { id: "backoffice", label: "Backoffice", icon: Headphones },
];

export function StatusBar({
  aiName,
  model,
}: {
  aiName: string;
  model?: { provider: string; model: string } | null;
}) {
  const connStatus = useStore((s) => s.connStatus);
  const state = useStore((s) => s.state);
  const mode = useStore((s) => s.mode);
  const role = useStore((s) => s.role);
  const setRole = useStore((s) => s.setRole);
  const backendUrl = useStore((s) => s.backendUrl);
  const capturing = useStore((s) => s.capturing);
  const connectorStatus = useStore((s) => s.connectorStatus);
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const conn = CONN[connStatus];

  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/60 px-5 py-3 backdrop-blur">
      <div className="flex items-center gap-3">
        <span className="text-lg font-semibold tracking-tight">{aiName}</span>
        <span className="hidden text-xs text-gray-400 sm:inline">
          assistente agêntica de reuniões
        </span>
        {model && (
          <span
            className="max-w-[40vw] truncate rounded-md bg-white/10 px-2 py-0.5 text-xs text-gray-300"
            title={`Provedor: ${model.provider}`}
          >
            {model.provider} · {model.model}
          </span>
        )}
        {backendUrl && (
          <span className="rounded-md bg-purple-500/15 px-2 py-0.5 text-xs text-purple-200" title={backendUrl}>
            remoto
          </span>
        )}
      </div>

      <div className="flex items-center gap-3 text-sm">
        {/* Papel do painel: participar localmente vs. monitorar (backoffice). */}
        <div
          role="tablist"
          aria-label="Papel do painel"
          className="flex rounded-lg bg-white/5 p-0.5"
        >
          {ROLES.map((r) => {
            const Icon = r.icon;
            return (
              <button
                key={r.id}
                role="tab"
                aria-selected={role === r.id}
                onClick={() => setRole(r.id)}
                className={cx(
                  "flex items-center gap-1 rounded-md px-2 py-1 text-xs transition",
                  role === r.id ? "bg-brand text-white" : "text-gray-400 hover:text-gray-200"
                )}
              >
                <Icon size={13} /> {r.label}
              </button>
            );
          })}
        </div>

        {(capturing || connectorStatus) && (
          <span
            className={cx(
              "hidden max-w-[28vw] truncate rounded-md px-2 py-0.5 text-xs lg:inline",
              capturing ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-gray-300"
            )}
            title={connectorStatus ?? undefined}
          >
            {capturing ? "● na reunião" : "conector"}
          </span>
        )}
        <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-xs text-sky-200">
          {MODE_LABEL[mode] ?? mode}
        </span>
        <span className="flex items-center gap-2" aria-live="polite">
          <span
            className={cx(
              "h-2.5 w-2.5 rounded-full",
              STATE_COLOR[state],
              (state === "processing" || state === "speaking") && "animate-pulse"
            )}
          />
          <span className="text-gray-200">{STATE_LABEL[state]}</span>
        </span>
        <span className={cx("rounded-md px-2 py-0.5 text-xs", conn.cls)} role="status">
          {conn.label}
        </span>
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label={theme === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro"}
          title={theme === "dark" ? "Tema claro" : "Tema escuro"}
          className="rounded-md p-1 text-gray-400 transition hover:bg-white/10 hover:text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>
    </header>
  );
}
