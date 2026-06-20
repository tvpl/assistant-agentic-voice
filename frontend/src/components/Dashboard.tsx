import { useEffect, useState } from "react";
import type { DashboardData } from "../types";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-gray-800 bg-black/20 p-4">
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-400">
        {title}
      </h3>
      {children}
    </div>
  );
}

function fmtDate(ts: number): string {
  return new Date(ts * 1000).toLocaleString();
}

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  if (loading) return <p className="p-6 text-gray-400">Carregando…</p>;
  if (!data) return <p className="p-6 text-gray-400">Sem dados ainda.</p>;

  return (
    <div className="space-y-4 overflow-y-auto p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Dashboard executivo</h2>
        <button
          onClick={load}
          className="rounded bg-gray-800 px-3 py-1.5 text-sm hover:bg-gray-700"
        >
          Atualizar
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card title="Média de score">
          <p className="text-4xl font-bold text-sky-300">{data.avg_score ?? "—"}</p>
          {data.scores.length > 1 && (
            <div className="mt-2 flex h-10 items-end gap-1">
              {data.scores
                .slice()
                .reverse()
                .map((s, i) => (
                  <div
                    key={i}
                    title={String(s)}
                    className="flex-1 rounded-t bg-sky-600"
                    style={{ height: `${Math.max(6, s)}%` }}
                  />
                ))}
            </div>
          )}
        </Card>

        <Card title="Tendência de sentimento">
          {data.sentiment_trend.length === 0 ? (
            <p className="text-sm text-gray-500">Sem registros.</p>
          ) : (
            <div className="flex h-10 items-end gap-1">
              {data.sentiment_trend
                .slice()
                .reverse()
                .map((s, i) => (
                  <div
                    key={i}
                    title={s.clima}
                    className="flex-1 rounded-t bg-emerald-600"
                    style={{ height: `${Math.max(6, (s.score ?? 0.5) * 100)}%` }}
                  />
                ))}
            </div>
          )}
        </Card>

        <Card title="Reuniões">
          <p className="text-4xl font-bold text-gray-200">{data.meetings.length}</p>
          <p className="text-xs text-gray-500">registradas na memória</p>
        </Card>
      </div>

      <Card title="Temas recorrentes">
        {data.recurring_themes.length === 0 ? (
          <p className="text-sm text-gray-500">Nenhum tema ainda.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {data.recurring_themes.map((t, i) => (
              <span
                key={i}
                className="rounded-full bg-gray-800 px-3 py-1 text-sm"
              >
                {t.tema} <span className="text-gray-500">×{t.count}</span>
              </span>
            ))}
          </div>
        )}
      </Card>

      <Card title="Decisões recentes">
        {data.decisions.length === 0 ? (
          <p className="text-sm text-gray-500">Nenhuma decisão registrada.</p>
        ) : (
          <ul className="list-disc space-y-1 pl-5 text-sm text-gray-200">
            {data.decisions.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Histórico de reuniões">
        <ul className="space-y-1 text-sm">
          {data.meetings.map((m) => (
            <li key={m.id} className="flex justify-between text-gray-300">
              <span>{m.title ?? `Reunião #${m.id}`}</span>
              <span className="text-gray-500">{fmtDate(m.started_at)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
