import {
  CheckSquare,
  ClipboardList,
  FileText,
  HelpCircle,
  Lightbulb,
  Zap,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStore } from "../store";
import { Markdown } from "./Markdown";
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
  const { t } = useTranslation();
  const summaries = useStore((s) => s.summaries);
  const latest = summaries[0];
  const win = latest?.window;
  return (
    <Card
      icon={<FileText size={14} />}
      title={win ? t("panels.summaryWin", { min: win }) : t("panels.summaryRecent")}
    >
      {!latest ? (
        <p className="text-sm text-gray-400">{t("panels.noSummary")}</p>
      ) : (
        <div className="space-y-2">
          {latest.data.resumo && <Markdown>{latest.data.resumo}</Markdown>}
          <List items={latest.data.temas} empty={t("panels.themes")} />
          {latest.data.decisoes?.length ? (
            <div>
              <p className="text-xs text-gray-400">{t("panels.decisions")}</p>
              <List items={latest.data.decisoes} empty="—" />
            </div>
          ) : null}
          {latest.data.proximos_passos?.length ? (
            <div>
              <p className="text-xs text-gray-400">{t("panels.nextSteps")}</p>
              <List items={latest.data.proximos_passos} empty="—" />
            </div>
          ) : null}
        </div>
      )}
    </Card>
  );
}

export function Insights() {
  const { t } = useTranslation();
  const insights = useStore((s) => s.insights);
  return (
    <Card icon={<Lightbulb size={14} />} title={t("panels.insights")}>
      {!insights ? (
        <p className="text-sm text-gray-400">{t("panels.noAnalysis")}</p>
      ) : (
        <div className="space-y-2">
          <div>
            <p className="text-xs text-amber-400">{t("panels.risks")}</p>
            {!insights.riscos || insights.riscos.length === 0 ? (
              <p className="text-sm text-gray-400">{t("panels.noRisks")}</p>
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
            <p className="text-xs text-emerald-400">{t("panels.opportunities")}</p>
            <List items={insights.oportunidades} empty={t("panels.none")} />
          </div>
          <div>
            <p className="text-xs text-purple-400">{t("panels.contradictions")}</p>
            <List items={insights.contradicoes} empty={t("panels.none")} />
          </div>
          <div>
            <p className="text-xs text-sky-400">{t("panels.missingInfo")}</p>
            <List items={insights.informacoes_faltantes} empty={t("panels.none")} />
          </div>
        </div>
      )}
    </Card>
  );
}

export function FinalSummary() {
  const { t } = useTranslation();
  const fs = useStore((s) => s.finalSummary);
  if (!fs) return null;
  return (
    <Card icon={<ClipboardList size={14} />} title={t("panels.finalTitle")}>
      <div className="space-y-2">
        {fs.resumo_executivo && <Markdown>{fs.resumo_executivo}</Markdown>}
        <div>
          <p className="text-xs text-gray-400">{t("panels.decisions")}</p>
          <List items={fs.decisoes} empty="—" />
        </div>
        <div>
          <p className="text-xs text-gray-400">{t("panels.nextSteps")}</p>
          <List
            items={fs.proximas_acoes?.map((a) =>
              a.responsavel ? `${a.acao} (${a.responsavel})` : a.acao
            )}
            empty="—"
          />
        </div>
        <div>
          <p className="text-xs text-amber-400">{t("panels.risks")}</p>
          <List items={fs.riscos} empty="—" />
        </div>
        <div>
          <p className="text-xs text-gray-400">{t("panels.pending")}</p>
          <List items={fs.pendencias} empty="—" />
        </div>
        <div>
          <p className="text-xs text-gray-400">{t("panels.futureQuestions")}</p>
          <List items={fs.perguntas_futuras} empty="—" />
        </div>
      </div>
    </Card>
  );
}

export function Interventions() {
  const { t } = useTranslation();
  const items = useStore((s) => s.interventions);
  if (items.length === 0) return null;
  return (
    <Card icon={<Zap size={14} className="text-amber-400" />} title={t("panels.interventions")}>
      <ul className="space-y-1 text-sm text-amber-200" aria-live="polite">
        {items.map((it, i) => (
          <li key={i}>• {it}</li>
        ))}
      </ul>
    </Card>
  );
}

export function ActionItems() {
  const { t } = useTranslation();
  const items = useStore((s) => s.actionItems);
  return (
    <Card icon={<CheckSquare size={14} />} title={t("panels.actionItems")}>
      {items.length === 0 ? (
        <p className="text-sm text-gray-400">{t("panels.noActions")}</p>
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
  const { t } = useTranslation();
  const questions = useStore((s) => s.questions);
  return (
    <Card icon={<HelpCircle size={14} />} title={t("panels.questions")}>
      {questions.length === 0 ? (
        <p className="text-sm text-gray-400">{t("panels.askQuestions")}</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {questions.map((q, i) => (
            <li key={i} className="rounded-lg bg-white/5 p-2">
              <p className="text-gray-100">{q.pergunta}</p>
              {q.motivo && <p className="mt-0.5 text-xs text-gray-400">{q.motivo}</p>}
              <button
                onClick={() => send({ command: "save_note", kind: "question", payload: q })}
                className="mt-1 rounded text-xs text-sky-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                {t("panels.saveNote")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
