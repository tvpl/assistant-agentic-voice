import { useState } from "react";

export function Controls({ send }: { send: (m: Record<string, unknown>) => void }) {
  const [capturing, setCapturing] = useState(false);

  const toggleCapture = () => {
    send({ command: capturing ? "stop_capture" : "start_capture" });
    setCapturing(!capturing);
  };

  return (
    <div className="flex flex-wrap gap-2">
      <button
        onClick={toggleCapture}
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
      <button
        onClick={() => send({ command: "request_questions", audience: "apresentador" })}
        className="rounded-lg bg-gray-800 px-3 py-1.5 text-sm hover:bg-gray-700"
      >
        Sugerir perguntas
      </button>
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
