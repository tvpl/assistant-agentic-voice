import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { useStore } from "../store";

/** Transcrição ao vivo + entrada manual (útil para testar sem áudio). */
export function Transcript({ send }: { send: (m: Record<string, unknown>) => void }) {
  const transcript = useStore((s) => s.transcript);
  const partial = useStore((s) => s.partial);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [speaker, setSpeaker] = useState("Participantes");

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript.length, partial]);

  const submit = () => {
    if (!text.trim()) return;
    send({ command: "add_segment", speaker, text });
    setText("");
  };

  return (
    <div className="flex h-full flex-col">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-400">
        Conversa em tempo real
      </h2>
      <div
        className="flex-1 overflow-y-auto rounded-lg bg-black/30 p-3 text-sm"
        role="log"
        aria-live="polite"
        aria-label="Transcrição da reunião"
      >
        {transcript.length === 0 && (
          <p className="text-gray-400">
            Sem fala ainda. Inicie a captura ou digite abaixo para simular.
          </p>
        )}
        {transcript.map((l, i) => (
          <p key={`${l.ts}-${i}`} className="mb-1.5">
            <span
              className={
                l.speaker === "Você"
                  ? "font-semibold text-sky-300"
                  : "font-semibold text-emerald-300"
              }
            >
              {l.speaker}:
            </span>{" "}
            <span className="text-gray-200">{l.text}</span>
          </p>
        ))}
        {partial && (
          <p className="mb-1.5 italic opacity-70">
            <span
              className={
                partial.speaker === "Você"
                  ? "font-semibold text-sky-300"
                  : "font-semibold text-emerald-300"
              }
            >
              {partial.speaker}:
            </span>{" "}
            <span className="text-gray-300">{partial.text}…</span>
          </p>
        )}
        <div ref={bottomRef} />
      </div>
      <div className="mt-2 flex gap-2">
        <select
          value={speaker}
          onChange={(e) => setSpeaker(e.target.value)}
          aria-label="Falante"
          className="rounded bg-gray-800 px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          <option>Participantes</option>
          <option>Você</option>
        </select>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Digite uma fala para simular…"
          aria-label="Simular uma fala"
          className="flex-1 rounded bg-gray-800 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        />
        <button
          onClick={submit}
          aria-label="Enviar fala"
          className="inline-flex items-center gap-1 rounded bg-sky-700 px-3 text-sm hover:bg-sky-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          <Send size={15} /> Enviar
        </button>
      </div>
    </div>
  );
}
