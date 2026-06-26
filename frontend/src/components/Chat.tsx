import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Send } from "lucide-react";
import { useStore } from "../store";
import { Markdown } from "./Markdown";
import { Spinner } from "./ui";

/** Conversa privada usuário ↔ IA, com o contexto da reunião. */
export function Chat({ send }: { send: (m: Record<string, unknown>) => void }) {
  const { t } = useTranslation();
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
    <div className="flex h-full flex-col rounded-xl border border-border bg-surface/70 p-4 shadow-card">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-400">
        {t("chat.title")}
      </h3>
      <div
        className="flex-1 space-y-2.5 overflow-y-auto text-sm"
        role="log"
        aria-live="polite"
        aria-label="Conversa com a IA"
      >
        {chat.length === 0 && <p className="text-gray-400">{t("chat.empty")}</p>}
        {chat.map((c, i) => (
          <div key={i} className={c.role === "user" ? "text-right" : "text-left"}>
            <span
              className={`inline-block max-w-[90%] rounded-2xl px-3 py-1.5 text-left ${
                c.role === "user"
                  ? "rounded-br-sm bg-brand text-white"
                  : "rounded-bl-sm bg-white/5 text-gray-100"
              }`}
            >
              {c.role === "assistant" ? <Markdown>{c.text}</Markdown> : c.text}
            </span>
          </div>
        ))}
        {streamingText && (
          <div className="text-left">
            <span className="inline-block max-w-[90%] rounded-2xl rounded-bl-sm bg-white/5 px-3 py-1.5 text-gray-100">
              <Markdown>{streamingText}</Markdown>
            </span>
          </div>
        )}
        {waiting && (
          <div className="text-left">
            <span className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm bg-white/5 px-3 py-1.5 text-gray-300">
              <Spinner /> {t("chat.typing")}
            </span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <div className="mt-3 flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder={t("chat.placeholder")}
          aria-label={t("chat.placeholder")}
          className="flex-1 rounded-lg border border-border bg-black/30 px-3 py-1.5 text-sm outline-none transition focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/40"
        />
        <button
          onClick={submit}
          aria-label={t("chat.send")}
          className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 text-sm font-medium text-white transition hover:bg-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Send size={15} /> {t("chat.send")}
        </button>
      </div>
    </div>
  );
}
