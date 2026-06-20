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

function List({ items, empty }: { items?: string[]; empty: string }) {
  if (!items || items.length === 0) return <p className="text-sm text-gray-500">{empty}</p>;
  return (
    <ul className="list-disc space-y-1 pl-4 text-sm text-gray-200">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

export function Summary() {
  const summaries = useStore((s) => s.summaries);
  const latest = summaries[0];
  return (
    <Card title="Resumo dos últimos minutos">
      {!latest ? (
        <p className="text-sm text-gray-500">Nenhum resumo ainda.</p>
      ) : (
        <div className="space-y-2">
          {latest.data.resumo && <p className="text-sm text-gray-200">{latest.data.resumo}</p>}
          <List items={latest.data.temas} empty="Sem temas." />
          {latest.data.decisoes?.length ? (
            <div>
              <p className="text-xs text-gray-400">Decisões</p>
              <List items={latest.data.decisoes} empty="—" />
            </div>
          ) : null}
          {latest.data.proximos_passos?.length ? (
            <div>
              <p className="text-xs text-gray-400">Próximos passos</p>
              <List items={latest.data.proximos_passos} empty="—" />
            </div>
          ) : null}
        </div>
      )}
    </Card>
  );
}

export function Insights() {
  const insights = useStore((s) => s.insights);
  return (
    <Card title="Insights · Riscos · Oportunidades">
      {!insights ? (
        <p className="text-sm text-gray-500">Sem análise ainda.</p>
      ) : (
        <div className="space-y-2">
          <div>
            <p className="text-xs text-amber-400">Riscos</p>
            <List
              items={insights.riscos?.map((r) =>
                r.severidade ? `[${r.severidade}] ${r.item}` : r.item
              )}
              empty="Nenhum risco."
            />
          </div>
          <div>
            <p className="text-xs text-emerald-400">Oportunidades</p>
            <List items={insights.oportunidades} empty="Nenhuma." />
          </div>
          <div>
            <p className="text-xs text-purple-400">Contradições</p>
            <List items={insights.contradicoes} empty="Nenhuma." />
          </div>
          <div>
            <p className="text-xs text-sky-400">Informações faltantes</p>
            <List items={insights.informacoes_faltantes} empty="Nenhuma." />
          </div>
        </div>
      )}
    </Card>
  );
}

export function FinalSummary() {
  const fs = useStore((s) => s.finalSummary);
  if (!fs) return null;
  return (
    <Card title="Resumo final · Ata">
      <div className="space-y-2">
        {fs.resumo_executivo && (
          <p className="text-sm text-gray-200">{fs.resumo_executivo}</p>
        )}
        <div>
          <p className="text-xs text-gray-400">Decisões</p>
          <List items={fs.decisoes} empty="—" />
        </div>
        <div>
          <p className="text-xs text-gray-400">Próximas ações</p>
          <List
            items={fs.proximas_acoes?.map((a) =>
              a.responsavel ? `${a.acao} (${a.responsavel})` : a.acao
            )}
            empty="—"
          />
        </div>
        <div>
          <p className="text-xs text-amber-400">Riscos</p>
          <List items={fs.riscos} empty="—" />
        </div>
        <div>
          <p className="text-xs text-gray-400">Pendências</p>
          <List items={fs.pendencias} empty="—" />
        </div>
        <div>
          <p className="text-xs text-gray-400">Perguntas futuras</p>
          <List items={fs.perguntas_futuras} empty="—" />
        </div>
      </div>
    </Card>
  );
}

export function Interventions() {
  const items = useStore((s) => s.interventions);
  if (items.length === 0) return null;
  return (
    <Card title="⚡ Auto-intervenções">
      <ul className="space-y-1 text-sm text-amber-200">
        {items.map((it, i) => (
          <li key={i}>• {it}</li>
        ))}
      </ul>
    </Card>
  );
}

export function Questions({ send }: { send: (m: Record<string, unknown>) => void }) {
  const questions = useStore((s) => s.questions);
  return (
    <Card title="Perguntas sugeridas">
      {questions.length === 0 ? (
        <p className="text-sm text-gray-500">Clique em “Sugerir perguntas”.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {questions.map((q, i) => (
            <li key={i} className="rounded bg-gray-800/60 p-2">
              <p className="text-gray-100">❓ {q.pergunta}</p>
              {q.motivo && <p className="mt-0.5 text-xs text-gray-400">{q.motivo}</p>}
              <button
                onClick={() =>
                  send({ command: "save_note", kind: "question", payload: q })
                }
                className="mt-1 text-xs text-sky-400 hover:underline"
              >
                salvar
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
