import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { authFetch, withKey } from "../api";
import { useStore } from "../store";

/** Modal que mostra a ata da reunião (Markdown) sem sair do painel. */
export function AtaModal({ onClose }: { onClose: () => void }) {
  const meetingId = useStore((s) => s.meetingId);
  const [md, setMd] = useState<string | null>(null);

  useEffect(() => {
    if (meetingId == null) return;
    authFetch(`/api/meeting/${meetingId}/export`)
      .then((r) => r.text())
      .then(setMd)
      .catch(() => setMd("Não foi possível carregar a ata."));
  }, [meetingId]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ata da reunião"
      onClick={onClose}
    >
      <div
        className="flex max-h-[80vh] w-full max-w-2xl flex-col rounded-lg border border-gray-700 bg-gray-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-800 px-4 py-2">
          <h3 className="text-sm font-semibold">Ata da reunião</h3>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="rounded p-1 text-gray-400 hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <X size={16} />
          </button>
        </div>
        <pre className="flex-1 overflow-auto whitespace-pre-wrap p-4 text-sm text-gray-200">
          {md ?? "Carregando…"}
        </pre>
        <div className="border-t border-gray-800 px-4 py-2 text-right">
          {meetingId != null && (
            <a
              href={withKey(`/api/meeting/${meetingId}/export`)}
              className="text-sm text-sky-400 hover:underline"
            >
              Baixar Markdown
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
