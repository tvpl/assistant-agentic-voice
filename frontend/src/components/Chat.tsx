import { useState } from "react";
import { useStore } from "../store";

/** Conversa privada usuário ↔ IA, com o contexto da reunião. */
export function Chat({ send }: { send: (m: Record<string, unknown>) => void }) {
  const chat = useStore((s) => s.chat);
  const pushChat = useStore((s) => s.pushChat);
  const [text, setText] = useState("");

  const submit = () => {
    if (!text.trim()) return;
    pushChat({ role: "user", text });
    send({ command: "chat", text });
    setText("");
  };

  return (
    <div className="flex h-full flex-col rounded-lg border border-gray-800 bg-black/20 p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
        Conversar com a IA (privado)
      </h3>
      <div className="flex-1 space-y-2 overflow-y-auto text-sm">
        {chat.length === 0 && (
          <p className="text-gray-500">Pergunte algo sobre a reunião ou peça uma opinião.</p>
        )}
        {chat.map((c, i) => (
          <div
            key={i}
            className={c.role === "user" ? "text-right" : "text-left"}
          >
            <span
              className={`inline-block rounded-lg px-2.5 py-1.5 ${
                c.role === "user" ? "bg-sky-800" : "bg-gray-800"
              }`}
            >
              {c.text}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Mensagem para a IA…"
          className="flex-1 rounded bg-gray-800 px-3 py-1.5 text-sm outline-none"
        />
        <button onClick={submit} className="rounded bg-sky-700 px-3 text-sm hover:bg-sky-600">
          Enviar
        </button>
      </div>
    </div>
  );
}
