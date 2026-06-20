import { useEffect, useState } from "react";
import { useStore } from "../store";

/**
 * Participação por voz — só com autorização.
 * O usuário pede uma fala; a IA PROPÕE o texto; o usuário edita/autoriza/descarta.
 * A IA nunca fala sozinha.
 */
export function VoicePanel({ send }: { send: (m: Record<string, unknown>) => void }) {
  const proposal = useStore((s) => s.proposal);
  const state = useStore((s) => s.state);
  const mode = useStore((s) => s.mode);
  const [draft, setDraft] = useState("");
  const voiceEnabled = mode === "participant" || mode === "auto";

  useEffect(() => {
    if (proposal) setDraft(proposal.text);
  }, [proposal]);

  return (
    <div className="rounded-lg border border-gray-800 bg-black/20 p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
        Participação por voz (com autorização)
      </h3>

      {!voiceEnabled && (
        <p className="mb-2 rounded bg-amber-950/60 px-2 py-1 text-xs text-amber-300">
          Ative o modo <strong>Participante</strong> para a IA falar na reunião.
        </p>
      )}

      <div className="mb-2 flex flex-wrap gap-2">
        <button
          onClick={() => send({ command: "propose_speech", kind: "responder" })}
          className="rounded bg-gray-800 px-2.5 py-1 text-xs hover:bg-gray-700"
        >
          Propor resposta
        </button>
        <button
          onClick={() => send({ command: "propose_speech", kind: "perguntar" })}
          className="rounded bg-gray-800 px-2.5 py-1 text-xs hover:bg-gray-700"
        >
          Propor pergunta
        </button>
        <button
          onClick={() => send({ command: "propose_speech", kind: "comentar" })}
          className="rounded bg-gray-800 px-2.5 py-1 text-xs hover:bg-gray-700"
        >
          Propor comentário
        </button>
      </div>

      {state === "speaking" && (
        <p className="mb-2 animate-pulse text-sm text-sky-300">🔊 Falando na reunião…</p>
      )}

      {proposal ? (
        <div className="space-y-2">
          <p className="text-xs text-gray-400">
            Proposta da IA ({proposal.kind}) — revise antes de autorizar:
          </p>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            className="w-full rounded bg-gray-800 p-2 text-sm outline-none"
          />
          <div className="flex gap-2">
            <button
              onClick={() => send({ command: "authorize_speech", text: draft })}
              className="rounded bg-emerald-700 px-3 py-1.5 text-sm hover:bg-emerald-600"
            >
              ✓ Autorizar e falar
            </button>
            <button
              onClick={() => send({ command: "cancel_speech" })}
              className="rounded bg-gray-700 px-3 py-1.5 text-sm hover:bg-gray-600"
            >
              Descartar
            </button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-gray-500">
          Peça uma fala acima. A IA propõe o texto; você revisa e autoriza.
        </p>
      )}
    </div>
  );
}
