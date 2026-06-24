import { useState } from "react";
import { useStore } from "../store";
import type { Mode } from "../types";
import { Button, Modal, cx } from "./ui";

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: "silent", label: "Silenciosa", hint: "Só escuta e transcreve" },
  { id: "copilot", label: "Copiloto", hint: "Insights só para você" },
  { id: "participant", label: "Participante", hint: "Pode falar (com autorização)" },
  { id: "auto", label: "Auto-intervenção", hint: "Pode intervir sozinha" },
];

export function ModeSelector({ send }: { send: (m: Record<string, unknown>) => void }) {
  const mode = useStore((s) => s.mode);
  const [confirmAuto, setConfirmAuto] = useState(false);

  const setMode = (id: Mode) => send({ command: "set_mode", mode: id });

  return (
    <div role="group" aria-label="Modo de operação da IA" className="flex flex-wrap gap-2">
      {MODES.map((m) => (
        <button
          key={m.id}
          title={m.hint}
          aria-pressed={mode === m.id}
          // Auto-intervenção pode falar/agir sozinha: confirma antes (Modal).
          onClick={() => (m.id === "auto" && mode !== "auto" ? setConfirmAuto(true) : setMode(m.id))}
          className={cx(
            "rounded-lg border px-3 py-1.5 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
            mode === m.id
              ? "border-brand bg-brand/15 text-brand-fg"
              : "border-border text-gray-200 hover:border-gray-500"
          )}
        >
          {m.label}
        </button>
      ))}

      {confirmAuto && (
        <Modal
          title="Ativar Auto-intervenção?"
          onClose={() => setConfirmAuto(false)}
          footer={
            <div className="flex justify-end gap-2">
              <Button onClick={() => setConfirmAuto(false)}>Cancelar</Button>
              <Button
                variant="primary"
                onClick={() => {
                  setMode("auto");
                  setConfirmAuto(false);
                }}
              >
                Ativar
              </Button>
            </div>
          }
        >
          <p className="text-sm text-gray-300">
            No modo <strong>Auto-intervenção</strong> a IA pode emitir alertas proativos e propor
            falas automaticamente ao detectar riscos ou contradições. A fala na reunião continua
            exigindo sua autorização. Deseja continuar?
          </p>
        </Modal>
      )}
    </div>
  );
}
