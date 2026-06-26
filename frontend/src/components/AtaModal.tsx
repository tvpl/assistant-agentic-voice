import { useEffect, useState } from "react";
import { authFetch, withKey } from "../api";
import { useStore } from "../store";
import { Markdown } from "./Markdown";
import { Modal, Spinner } from "./ui";

/** Modal que mostra a ata da reunião (Markdown renderizado) sem sair do painel. */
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
    <Modal
      title="Ata da reunião"
      size="lg"
      onClose={onClose}
      footer={
        meetingId != null && (
          <div className="text-right">
            <a
              href={withKey(`/api/meeting/${meetingId}/export`)}
              className="text-sm text-brand-fg hover:underline"
            >
              Baixar Markdown
            </a>
          </div>
        )
      }
    >
      {md == null ? (
        <p className="flex items-center gap-2 text-sm text-gray-400">
          <Spinner /> Carregando…
        </p>
      ) : (
        <Markdown>{md}</Markdown>
      )}
    </Modal>
  );
}
