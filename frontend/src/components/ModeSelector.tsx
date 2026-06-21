import { useStore } from "../store";
import type { Mode } from "../types";

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: "silent", label: "Silenciosa", hint: "Só escuta e transcreve" },
  { id: "copilot", label: "Copiloto", hint: "Insights só para você" },
  { id: "participant", label: "Participante", hint: "Pode falar (com autorização)" },
  { id: "auto", label: "Auto-intervenção", hint: "Pode intervir sozinha" },
];

export function ModeSelector({ send }: { send: (m: Record<string, unknown>) => void }) {
  const mode = useStore((s) => s.mode);
  return (
    <div
      role="group"
      aria-label="Modo de operação da IA"
      className="flex flex-wrap gap-2"
    >
      {MODES.map((m) => (
        <button
          key={m.id}
          title={m.hint}
          aria-pressed={mode === m.id}
          onClick={() => {
            // Auto-intervenção pode falar/agir sozinha: confirma antes.
            if (
              m.id === "auto" &&
              !window.confirm(
                "Modo Auto-intervenção: a IA poderá intervir proativamente. Continuar?"
              )
            )
              return;
            send({ command: "set_mode", mode: m.id });
          }}
          className={`rounded-lg border px-3 py-1.5 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
            mode === m.id
              ? "border-sky-500 bg-sky-950 text-sky-200"
              : "border-gray-700 text-gray-200 hover:border-gray-500"
          }`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}
