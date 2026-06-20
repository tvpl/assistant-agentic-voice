import { useEffect, useRef, useState } from "react";
import { useStore } from "../store";

/** Transcrição ao vivo + entrada manual (útil para testar sem áudio). */
export function Transcript({ send }: { send: (m: Record<string, unknown>) => void }) {
  const transcript = useStore((s) => s.transcript);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [speaker, setSpeaker] = useState("Participantes");

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript.length]);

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
      <div className="flex-1 overflow-y-auto rounded-lg bg-black/30 p-3 text-sm">
        {transcript.length === 0 && (
          <p className="text-gray-500">
            Sem fala ainda. Inicie a captura ou digite abaixo para simular.
          </p>
        )}
        {transcript.map((l, i) => (
          <div key={i} className="mb-1.5">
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
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="mt-2 flex gap-2">
        <select
          value={speaker}
          onChange={(e) => setSpeaker(e.target.value)}
          className="rounded bg-gray-800 px-2 text-sm"
        >
          <option>Participantes</option>
          <option>Você</option>
        </select>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Digite uma fala para simular…"
          className="flex-1 rounded bg-gray-800 px-3 py-1.5 text-sm outline-none"
        />
        <button onClick={submit} className="rounded bg-sky-700 px-3 text-sm hover:bg-sky-600">
          Enviar
        </button>
      </div>
    </div>
  );
}
