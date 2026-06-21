import {
  CheckSquare,
  ClipboardList,
  FileText,
  HelpCircle,
  Lightbulb,
  Zap,
} from "lucide-react";
import { useStore } from "../store";
import { Badge, Card } from "./ui";

function fmtTs(ts?: number | null): string | null {
  if (!ts) return null;
  return new Date(ts * 1000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function List({ items, empty }: { items?: string[]; empty: string }) {
  if (!items || items.length === 0) return <p className="text-sm text-gray-400">{empty}</p>;
  return (
    <ul className="list-disc space-y-1 pl-4 text-sm text-gray-200">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

const SEV_TONE: Record<string, "red" | "amber" | "neutral"> = {
  alta: "red",
  media: "amber",
  média: "amber",
  baixa: "neutral",
};

export function Summary() {
  const summaries = useStore((s) => s.summaries);
  const latest = summaries[0];
  const win = latest?.window;
  return (
    <Card
      icon={<FileText size={14} />}
      title={win ? `Resumo (últimos ${win} min)` : "Resumo recente"}
    >
      {!latest ? (
        <p className="text-sm text-gray-400">Nenhum resumo ainda.</p>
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
    <Card icon={<Lightbulb size={14} />} title="Insights · Riscos · Oportunidades">
      {!insights ? (
        <p className="text-sm text-gray-400">Sem análise ainda.</p>
      ) : (
        <div className="space-y-2">
          <div>
            <p className="text-xs text-amber-400">Riscos</p>
            {!insights.riscos || insights.riscos.length === 0 ? (
              <p className="text-sm text-gray-400">Nenhum risco.</p>
            ) : (
              <ul className="space-y-1 text-sm text-gray-200">
                {insights.riscos.map((r, i) => {
                  const t = fmtTs(r.ts);
                  return (
                    <li key={i} className="flex items-start gap-1.5">
                      {r.severidade && (
                        <Badge tone={SEV_TONE[r.severidade.toLowerCase()] ?? "neutral"}>
                          {r.severidade}
                        </Badge>
                      )}
                      <span>
                        {r.item}
                        {t && <span className="ml-1 text-xs text-gray-500">↳ {t}</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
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
    <Card icon={<ClipboardList size={14} />} title="Resumo final · Ata">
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
    <Card icon={<Zap size={14} className="text-amber-400" />} title="Auto-intervenções">
      <ul className="space-y-1 text-sm text-amber-200" aria-live="polite">
        {items.map((it, i) => (
          <li key={i}>• {it}</li>
        ))}
      </ul>
    </Card>
  );
}

export function ActionItems() {
  const items = useStore((s) => s.actionItems);
  return (
    <Card icon={<CheckSquare size={14} />} title="Action items">
      {items.length === 0 ? (
        <p className="text-sm text-gray-400">Nenhuma ação detectada ainda.</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {items.map((a, i) => (
            <li key={i} className="flex items-start gap-1.5">
              <CheckSquare size={14} className="mt-0.5 shrink-0 text-emerald-400" />
              <span>
                {a.acao}
                {(a.responsavel || a.prazo) && (
                  <span className="ml-1 text-xs text-gray-400">
                    {a.responsavel ? `· ${a.responsavel}` : ""}
                    {a.prazo ? ` · ${a.prazo}` : ""}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function Questions({ send }: { send: (m: Record<string, unknown>) => void }) {
  const questions = useStore((s) => s.questions);
  return (
    <Card icon={<HelpCircle size={14} />} title="Perguntas sugeridas">
      {questions.length === 0 ? (
        <p className="text-sm text-gray-400">Clique em “Sugerir perguntas”.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {questions.map((q, i) => (
            <li key={i} className="rounded bg-gray-800/60 p-2">
              <p className="text-gray-100">{q.pergunta}</p>
              {q.motivo && <p className="mt-0.5 text-xs text-gray-400">{q.motivo}</p>}
              <button
                onClick={() => send({ command: "save_note", kind: "question", payload: q })}
                className="mt-1 rounded text-xs text-sky-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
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
