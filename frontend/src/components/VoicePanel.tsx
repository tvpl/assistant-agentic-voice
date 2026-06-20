import { useEffect, useState } from "react";
import { Check, MessageSquare, Mic, Volume2, X } from "lucide-react";
import { useStore } from "../store";
import { Button } from "./ui";

/**
 * Participação por voz — só com autorização.
 * O usuário pede uma fala; a IA PROPÕE o texto; o usuário edita/autoriza/descarta.
 * A IA nunca fala sozinha.
 */
export function VoicePanel({ send }: { send: (m: Record<string, unknown>) => void }) {
  const proposal = useStore((s) => s.proposal);
  const state = useStore((s) => s.state);
  const mode = useStore((s) => s.mode);
  const busy = useStore((s) => s.busy);
  const pendingKind = useStore((s) => s.pendingKind);
  const markPending = useStore((s) => s.markPending);
  const [draft, setDraft] = useState("");
  const voiceEnabled = mode === "participant" || mode === "auto";
  const proposing = busy && pendingKind === "propose_speech";

  useEffect(() => {
    if (proposal) setDraft(proposal.text);
  }, [proposal]);

  const propose = (kind: string) => {
    markPending("propose_speech");
    send({ command: "propose_speech", kind });
  };

  return (
    <div className="rounded-lg border border-gray-800 bg-black/20 p-3">
      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-400">
        <Mic size={14} /> Participação por voz (com autorização)
      </h3>

      {!voiceEnabled && (
        <p className="mb-2 rounded bg-amber-950/60 px-2 py-1 text-xs text-amber-300">
          Ative o modo <strong>Participante</strong> para a IA falar na reunião.
        </p>
      )}

      <div className="mb-2 flex flex-wrap gap-2">
        <Button
          icon={<MessageSquare size={14} />}
          disabled={!voiceEnabled || busy}
          loading={proposing}
          onClick={() => propose("responder")}
        >
          Propor resposta
        </Button>
        <Button
          disabled={!voiceEnabled || busy}
          onClick={() => propose("perguntar")}
        >
          Propor pergunta
        </Button>
        <Button
          disabled={!voiceEnabled || busy}
          onClick={() => propose("comentar")}
        >
          Propor comentário
        </Button>
      </div>

      {state === "speaking" && (
        <p className="mb-2 flex animate-pulse items-center gap-1.5 text-sm text-sky-300">
          <Volume2 size={15} /> Falando na reunião…
        </p>
      )}

      {proposal ? (
        <div className="space-y-2">
          <p className="text-xs text-gray-400">
            Proposta da IA ({proposal.kind}) — revise antes de autorizar (Ctrl+Enter para
            autorizar):
          </p>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey))
                send({ command: "authorize_speech", text: draft });
              if (e.key === "Escape") send({ command: "cancel_speech" });
            }}
            rows={3}
            aria-label="Texto da fala proposta"
            className="w-full rounded bg-gray-800 p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          />
          <div className="flex gap-2">
            <Button
              variant="success"
              icon={<Check size={15} />}
              onClick={() => send({ command: "authorize_speech", text: draft })}
            >
              Autorizar e falar
            </Button>
            <Button icon={<X size={15} />} onClick={() => send({ command: "cancel_speech" })}>
              Descartar
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-gray-400">
          Peça uma fala acima. A IA propõe o texto; você revisa e autoriza.
        </p>
      )}
    </div>
  );
}
