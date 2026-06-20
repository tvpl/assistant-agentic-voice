import { useStore } from "../store";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-gray-800 bg-black/20 p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
        {title}
      </h3>
      {children}
    </div>
  );
}

const CLIMA_COLOR: Record<string, string> = {
  positivo: "bg-emerald-500",
  neutro: "bg-gray-400",
  tenso: "bg-amber-500",
  negativo: "bg-red-500",
};

export function SentimentBar() {
  const sentiment = useStore((s) => s.sentiment);
  const history = useStore((s) => s.sentimentHistory);
  if (!sentiment) return null;
  const pct = Math.round((sentiment.score ?? 0.5) * 100);
  const clima = (sentiment.clima ?? "neutro").toLowerCase();
  return (
    <Card title="Clima · Sentimento">
      <div className="flex items-center gap-2">
        <span className={`h-3 w-3 rounded-full ${CLIMA_COLOR[clima] ?? "bg-gray-400"}`} />
        <span className="text-sm capitalize">{clima}</span>
        <span className="ml-auto text-xs text-gray-400">{pct}% positivo</span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded bg-gray-800">
        <div
          className="h-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      {sentiment.resumo && (
        <p className="mt-2 text-sm text-gray-300">{sentiment.resumo}</p>
      )}
      {history.length > 1 && (
        <div className="mt-2 flex h-8 items-end gap-0.5">
          {history.map((h, i) => (
            <div
              key={i}
              title={h.clima}
              className="flex-1 rounded-t bg-sky-600"
              style={{ height: `${Math.max(6, (h.score ?? 0.5) * 100)}%` }}
            />
          ))}
        </div>
      )}
      {sentiment.tensoes && sentiment.tensoes.length > 0 && (
        <ul className="mt-2 list-disc pl-4 text-xs text-amber-300">
          {sentiment.tensoes.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function ScorePanel() {
  const score = useStore((s) => s.score);
  if (!score) return null;
  const dims = Object.entries(score.dimensoes ?? {});
  return (
    <Card title="Score da reunião">
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-bold text-sky-300">{score.nota_geral ?? "—"}</span>
        <span className="text-sm text-gray-400">/ 100</span>
      </div>
      {score.justificativa && (
        <p className="mt-1 text-sm text-gray-300">{score.justificativa}</p>
      )}
      <div className="mt-2 space-y-1">
        {dims.map(([k, v]) => (
          <div key={k} className="text-xs">
            <div className="flex justify-between">
              <span className="capitalize text-gray-400">{k.replace("_", " ")}</span>
              <span>{v}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded bg-gray-800">
              <div className="h-full bg-sky-500" style={{ width: `${v}%` }} />
            </div>
          </div>
        ))}
      </div>
      {score.melhorias && score.melhorias.length > 0 && (
        <div className="mt-2">
          <p className="text-xs text-gray-400">Como melhorar</p>
          <ul className="list-disc pl-4 text-sm text-gray-200">
            {score.melhorias.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

export function CoachingPanel() {
  const coaching = useStore((s) => s.coaching);
  if (!coaching) return null;
  const a = coaching.apresentacao ?? {};
  return (
    <Card title="Coaching · Participação">
      <div className="space-y-1 text-sm">
        {a.ritmo && (
          <p>
            <span className="text-gray-400">Ritmo:</span> {a.ritmo}
          </p>
        )}
        {a.clareza && (
          <p>
            <span className="text-gray-400">Clareza:</span> {a.clareza}
          </p>
        )}
        {a.pontos_fortes && a.pontos_fortes.length > 0 && (
          <div>
            <p className="text-xs text-emerald-400">Pontos fortes</p>
            <ul className="list-disc pl-4">
              {a.pontos_fortes.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </div>
        )}
        {a.a_melhorar && a.a_melhorar.length > 0 && (
          <div>
            <p className="text-xs text-amber-400">A melhorar</p>
            <ul className="list-disc pl-4">
              {a.a_melhorar.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </div>
        )}
        {coaching.participantes && coaching.participantes.length > 0 && (
          <div>
            <p className="text-xs text-gray-400">Participantes</p>
            <ul className="space-y-0.5">
              {coaching.participantes.map((p, i) => (
                <li key={i}>
                  <span className="text-sky-300">{p.nome}:</span> {p.observacao}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Card>
  );
}
