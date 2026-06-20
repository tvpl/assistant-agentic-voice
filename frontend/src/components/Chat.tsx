import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { useStore } from "../store";
import { Spinner } from "./ui";

/** Conversa privada usuário ↔ IA, com o contexto da reunião. */
export function Chat({ send }: { send: (m: Record<string, unknown>) => void }) {
  const chat = useStore((s) => s.chat);
  const pushChat = useStore((s) => s.pushChat);
  const markPending = useStore((s) => s.markPending);
  const busy = useStore((s) => s.busy);
  const pendingKind = useStore((s) => s.pendingKind);
  const streamingText = useStore((s) => s.streamingText);
  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  // "Aguardando" só até o primeiro delta chegar; depois mostramos o texto.
  const waiting = busy && pendingKind === "chat" && !streamingText;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat.length, waiting, streamingText]);

  const submit = () => {
    if (!text.trim()) return;
    pushChat({ role: "user", text });
    markPending("chat");
    send({ command: "chat", text });
    setText("");
  };

  return (
    <div className="flex h-full flex-col rounded-lg border border-gray-800 bg-black/20 p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
        Conversar com a IA (privado)
      </h3>
      <div
        className="flex-1 space-y-2 overflow-y-auto text-sm"
        role="log"
        aria-live="polite"
        aria-label="Conversa com a IA"
      >
        {chat.length === 0 && (
          <p className="text-gray-400">Pergunte algo sobre a reunião ou peça uma opinião.</p>
        )}
        {chat.map((c, i) => (
          <div key={i} className={c.role === "user" ? "text-right" : "text-left"}>
            <span
              className={`inline-block rounded-lg px-2.5 py-1.5 ${
                c.role === "user" ? "bg-sky-800 text-white" : "bg-gray-800 text-gray-100"
              }`}
            >
              {c.text}
            </span>
          </div>
        ))}
        {streamingText && (
          <div className="text-left">
            <span className="inline-block rounded-lg bg-gray-800 px-2.5 py-1.5 text-gray-100">
              {streamingText}
              <span className="animate-pulse">▌</span>
            </span>
          </div>
        )}
        {waiting && (
          <div className="text-left">
            <span className="inline-flex items-center gap-2 rounded-lg bg-gray-800 px-2.5 py-1.5 text-gray-300">
              <Spinner /> digitando…
            </span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <div className="mt-2 flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Mensagem para a IA…"
          aria-label="Mensagem para a IA"
          className="flex-1 rounded bg-gray-800 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        />
        <button
          onClick={submit}
          aria-label="Enviar mensagem"
          className="inline-flex items-center gap-1 rounded bg-sky-700 px-3 text-sm hover:bg-sky-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          <Send size={15} /> Enviar
        </button>
      </div>
    </div>
  );
}
