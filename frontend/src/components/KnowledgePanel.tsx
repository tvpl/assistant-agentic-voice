import { useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { authFetch } from "../api";
import { Button, Card } from "./ui";

interface KbDoc {
  id: number;
  source: string | null;
  title: string | null;
  preview: string;
  created_at: number;
}

export function KnowledgePanel() {
  const [docs, setDocs] = useState<KbDoc[]>([]);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    authFetch("/api/kb")
      .then((r) => r.json())
      .then((d) => setDocs(d.documents ?? []))
      .catch(() => setDocs([]));
  }, []);

  useEffect(load, [load]);

  const add = async () => {
    if (!text.trim()) return;
    setSaving(true);
    try {
      await authFetch("/api/kb", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, title: title || null }),
      });
      setText("");
      setTitle("");
      load();
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    await authFetch(`/api/kb/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-4 overflow-y-auto p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Base de conhecimento</h2>
        <Button icon={<RefreshCw size={15} />} onClick={load}>
          Atualizar
        </Button>
      </div>

      <Card title="Adicionar conhecimento">
        <div className="space-y-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título (opcional)"
            aria-label="Título do documento"
            className="w-full rounded bg-gray-800 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder="Cole notas, políticas, contexto… (será indexado para a IA consultar)"
            aria-label="Conteúdo do documento"
            className="w-full rounded bg-gray-800 p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          />
          <Button variant="primary" icon={<Plus size={15} />} loading={saving} onClick={add}>
            Adicionar
          </Button>
        </div>
      </Card>

      <Card title={`Documentos (${docs.length})`}>
        {docs.length === 0 ? (
          <p className="text-sm text-gray-400">Nenhum documento indexado.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {docs.map((d) => (
              <li key={d.id} className="flex items-start justify-between gap-2 rounded bg-gray-800/50 p-2">
                <div className="min-w-0">
                  <p className="font-medium text-gray-100">
                    {d.title || d.source || `Documento #${d.id}`}
                  </p>
                  <p className="truncate text-xs text-gray-400">{d.preview}</p>
                </div>
                <button
                  onClick={() => remove(d.id)}
                  aria-label="Remover documento"
                  className="shrink-0 rounded p-1 text-gray-400 hover:bg-red-900/50 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                >
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
