import { useState } from "react";
import { useStore } from "../store";

const AUDIENCES = ["apresentador", "entrevistado", "cliente", "executivo", "equipe"];

export function Controls({ send }: { send: (m: Record<string, unknown>) => void }) {
  // Estado da captura vem do backend (evento "capture") — sem dessincronização.
  const capturing = useStore((s) => s.capturing);
  const [audience, setAudience] = useState(AUDIENCES[0]);

  const toggleCapture = () => {
    send({ command: capturing ? "stop_capture" : "start_capture" });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        onClick={toggleCapture}
        aria-label={capturing ? "Parar captura de áudio" : "Iniciar captura de áudio"}
        className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
          capturing ? "bg-red-700 hover:bg-red-600" : "bg-emerald-700 hover:bg-emerald-600"
        }`}
      >
        {capturing ? "⏹ Parar captura" : "🎙 Iniciar captura"}
      </button>
      <button
        onClick={() => send({ command: "request_summary", last_minutes: 5 })}
        className="rounded-lg bg-gray-800 px-3 py-1.5 text-sm hover:bg-gray-700"
      >
        Resumir agora
      </button>
      <div className="flex items-center gap-1">
        <button
          onClick={() => send({ command: "request_questions", audience })}
          className="rounded-lg bg-gray-800 px-3 py-1.5 text-sm hover:bg-gray-700"
        >
          Sugerir perguntas
        </button>
        <select
          value={audience}
          onChange={(e) => setAudience(e.target.value)}
          aria-label="Público das perguntas"
          className="rounded bg-gray-800 px-1.5 py-1.5 text-xs capitalize outline-none"
        >
          {AUDIENCES.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>
      <button
        onClick={() => send({ command: "request_risks" })}
        className="rounded-lg bg-gray-800 px-3 py-1.5 text-sm hover:bg-gray-700"
      >
        Riscos & oportunidades
      </button>
      <button
        onClick={() => send({ command: "request_sentiment" })}
        className="rounded-lg bg-gray-800 px-3 py-1.5 text-sm hover:bg-gray-700"
      >
        Sentimento
      </button>
      <button
        onClick={() => send({ command: "request_score" })}
        className="rounded-lg bg-gray-800 px-3 py-1.5 text-sm hover:bg-gray-700"
      >
        Score
      </button>
      <button
        onClick={() => send({ command: "request_coaching" })}
        className="rounded-lg bg-gray-800 px-3 py-1.5 text-sm hover:bg-gray-700"
      >
        Coaching
      </button>
      <button
        onClick={() => send({ command: "final_summary" })}
        className="rounded-lg bg-gray-800 px-3 py-1.5 text-sm hover:bg-gray-700"
      >
        Resumo final / ata
      </button>
    </div>
  );
}
