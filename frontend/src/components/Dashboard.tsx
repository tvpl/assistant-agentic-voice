import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshCw } from "lucide-react";
import type { DashboardData } from "../types";
import { authFetch, withKey } from "../api";
import { ScoresChart, SentimentTrendChart } from "./Charts";
import { Button, Card } from "./ui";

function fmtDate(ts: number): string {
  return new Date(ts * 1000).toLocaleString();
}

function Skeleton() {
  return (
    <div className="space-y-4 p-4" aria-busy="true" aria-label="Carregando dashboard">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-lg bg-gray-800/40" />
        ))}
      </div>
      <div className="h-24 animate-pulse rounded-lg bg-gray-800/40" />
      <div className="h-40 animate-pulse rounded-lg bg-gray-800/40" />
    </div>
  );
}

export function Dashboard() {
  const { t } = useTranslation();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = () => {
    setLoading(true);
    setError(false);
    authFetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  if (loading) return <Skeleton />;

  if (error) {
    return (
      <div className="space-y-3 p-6 text-gray-300">
        <p>{t("dashboard.loadError")}</p>
        <Button icon={<RefreshCw size={15} />} onClick={load}>
          {t("common.retry")}
        </Button>
      </div>
    );
  }

  if (!data) return <p className="p-6 text-gray-400">{t("common.loading")}</p>;

  return (
    <div className="space-y-4 overflow-y-auto p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{t("dashboard.title")}</h2>
        <Button icon={<RefreshCw size={15} />} onClick={load}>
          {t("dashboard.refresh")}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card title={t("dashboard.avgScore")}>
          <p className="text-4xl font-bold text-brand-fg">{data.avg_score ?? "—"}</p>
          {data.scores.length > 1 && <ScoresChart scores={data.scores} />}
        </Card>

        <Card title={t("dashboard.sentimentTrend")}>
          {data.sentiment_trend.length === 0 ? (
            <p className="text-sm text-gray-400">{t("dashboard.noRecords")}</p>
          ) : (
            <SentimentTrendChart points={data.sentiment_trend} />
          )}
        </Card>

        <Card title={t("dashboard.meetings")}>
          <p className="text-4xl font-bold text-gray-200">{data.meetings.length}</p>
          <p className="text-xs text-gray-400">{t("dashboard.inMemory")}</p>
        </Card>
      </div>

      {data.llm && (
        <Card title={t("dashboard.modelUsage")}>
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <p className="text-2xl font-bold text-sky-300">
                US$ {data.llm.cost_usd.toFixed(2)}
              </p>
              <p className="text-xs text-gray-400">{t("dashboard.cost")}</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-200">{data.llm.total_tokens}</p>
              <p className="text-xs text-gray-400">{t("dashboard.tokens")}</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-200">{data.llm.calls}</p>
              <p className="text-xs text-gray-400">{t("dashboard.calls")}</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-200">{data.llm.avg_latency_s}s</p>
              <p className="text-xs text-gray-400">{t("dashboard.latency")}</p>
            </div>
          </div>
        </Card>
      )}

      <Card title={t("dashboard.recurringThemes")}>
        {data.recurring_themes.length === 0 ? (
          <p className="text-sm text-gray-400">{t("dashboard.noThemes")}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {data.recurring_themes.map((t, i) => (
              <span key={i} className="rounded-full bg-gray-800 px-3 py-1 text-sm">
                {t.tema} <span className="text-gray-400">×{t.count}</span>
              </span>
            ))}
          </div>
        )}
      </Card>

      <Card title={t("dashboard.recentDecisions")}>
        {data.decisions.length === 0 ? (
          <p className="text-sm text-gray-400">{t("dashboard.noDecisions")}</p>
        ) : (
          <ul className="list-disc space-y-1 pl-5 text-sm text-gray-200">
            {data.decisions.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={t("dashboard.history")}>
        <ul className="space-y-1 text-sm">
          {data.meetings.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-2 text-gray-300">
              <span className="truncate">{m.title ?? `#${m.id}`}</span>
              <span className="flex items-center gap-3 whitespace-nowrap">
                <span className="text-gray-400">{fmtDate(m.started_at)}</span>
                <a
                  href={withKey(`/api/meeting/${m.id}/export`)}
                  className="rounded text-sky-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  title={t("controls.exportAta")}
                >
                  {t("dashboard.viewAta")}
                </a>
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
