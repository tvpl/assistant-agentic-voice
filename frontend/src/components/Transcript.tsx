import { useMemo, useState } from "react";
import { Search, Send } from "lucide-react";
import { Virtuoso } from "react-virtuoso";
import { useStore } from "../store";

/** Transcrição ao vivo (virtualizada) + busca + entrada manual. */
export function Transcript({ send }: { send: (m: Record<string, unknown>) => void }) {
  const transcript = useStore((s) => s.transcript);
  const partial = useStore((s) => s.partial);
  const [text, setText] = useState("");
  const [speaker, setSpeaker] = useState("Participantes");
  const [filter, setFilter] = useState("");

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return transcript;
    return transcript.filter(
      (l) => l.text.toLowerCase().includes(q) || l.speaker.toLowerCase().includes(q)
    );
  }, [transcript, filter]);

  const submit = () => {
    if (!text.trim()) return;
    send({ command: "add_segment", speaker, text });
    setText("");
  };

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400">
          Conversa em tempo real
        </h2>
        <div className="flex items-center gap-1 rounded bg-gray-800 px-2">
          <Search size={13} className="text-gray-500" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Buscar…"
            aria-label="Buscar na transcrição"
            className="w-24 bg-transparent py-1 text-xs outline-none focus-visible:ring-0"
          />
        </div>
      </div>

      <div className="flex-1 overflow-hidden rounded-lg bg-black/30">
        {filtered.length === 0 ? (
          <p className="p-3 text-sm text-gray-400">
            {transcript.length === 0
              ? "Sem fala ainda. Inicie a captura ou digite abaixo para simular."
              : "Nenhum resultado para a busca."}
          </p>
        ) : (
          <Virtuoso
            data={filtered}
            followOutput="smooth"
            className="h-full"
            aria-label="Transcrição da reunião"
            itemContent={(_i, l) => (
              <div className="px-3 py-0.5 text-sm">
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
            )}
          />
        )}
      </div>

      {partial && (
        <p className="mt-1 px-1 text-sm italic opacity-70">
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
