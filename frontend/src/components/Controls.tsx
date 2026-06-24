import { useState } from "react";
import {
  AlertTriangle,
  ClipboardList,
  Download,
  FileText,
  Gauge,
  Eye,
  GraduationCap,
  HelpCircle,
  ListChecks,
  Mic,
  Sparkles,
  Smile,
  Square,
  Upload,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStore } from "../store";
import { authFetch, withKey } from "../api";
import { Button } from "./ui";

const AUDIENCES = ["apresentador", "entrevistado", "cliente", "executivo", "equipe"];

export function Controls({
  send,
  onShowAta,
}: {
  send: (m: Record<string, unknown>) => void;
  onShowAta?: () => void;
}) {
  const { t } = useTranslation();
  // Estado da captura vem do backend (evento "capture") — sem dessincronização.
  const capturing = useStore((s) => s.capturing);
  const busy = useStore((s) => s.busy);
  const pendingKind = useStore((s) => s.pendingKind);
  const meetingId = useStore((s) => s.meetingId);
  const markPending = useStore((s) => s.markPending);
  const setToast = useStore((s) => s.setToast);
  const setError = useStore((s) => s.setError);
  const [audience, setAudience] = useState(AUDIENCES[0]);
  const [sendingNotion, setSendingNotion] = useState(false);

  const sendToNotion = async () => {
    if (meetingId == null) return;
    setSendingNotion(true);
    try {
      const r = await authFetch(`/api/meeting/${meetingId}/export/notion`, {
        method: "POST",
      });
      const d = await r.json();
      if (d.ok) setToast("Ata enviada ao Notion!");
      else setError(d.message ?? "Falha ao enviar ao Notion.");
    } catch {
      setError("Falha ao enviar ao Notion.");
    } finally {
      setSendingNotion(false);
    }
  };

  const toggleCapture = () => {
    send({ command: capturing ? "stop_capture" : "start_capture" });
  };

  // Dispara um comando de análise marcando-o como pendente (feedback de loading).
  const run = (command: string, extra: Record<string, unknown> = {}) => {
    markPending(command);
    send({ command, ...extra });
  };

  const loading = (cmd: string) => busy && pendingKind === cmd;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant={capturing ? "danger" : "success"}
        icon={capturing ? <Square size={15} /> : <Mic size={15} />}
        onClick={toggleCapture}
        aria-label={capturing ? t("controls.stop") : t("controls.start")}
      >
        {capturing ? t("controls.stop") : t("controls.start")}
      </Button>

      <Button
        variant="primary"
        icon={<Sparkles size={15} />}
        loading={loading("agent_turn")}
        disabled={busy}
        onClick={() => run("agent_turn")}
        title={t("controls.agentTitle")}
      >
        {t("controls.agent")}
      </Button>
      <Button
        icon={<FileText size={15} />}
        loading={loading("request_summary")}
        disabled={busy}
        onClick={() => run("request_summary", { last_minutes: 5 })}
      >
        {t("controls.summary")}
      </Button>

      <div className="flex items-center gap-1">
        <Button
          icon={<HelpCircle size={15} />}
          loading={loading("request_questions")}
          disabled={busy}
          onClick={() => run("request_questions", { audience })}
        >
          {t("controls.questions")}
        </Button>
        <select
          value={audience}
          onChange={(e) => setAudience(e.target.value)}
          aria-label="Público das perguntas"
          className="rounded bg-gray-800 px-1.5 py-1.5 text-xs capitalize outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          {AUDIENCES.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>

      <Button
        icon={<AlertTriangle size={15} />}
        loading={loading("request_risks")}
        disabled={busy}
        onClick={() => run("request_risks")}
      >
        {t("controls.risks")}
      </Button>
      <Button
        icon={<Smile size={15} />}
        loading={loading("request_sentiment")}
        disabled={busy}
        onClick={() => run("request_sentiment")}
      >
        {t("controls.sentiment")}
      </Button>
      <Button
        icon={<Gauge size={15} />}
        loading={loading("request_score")}
        disabled={busy}
        onClick={() => run("request_score")}
      >
        {t("controls.score")}
      </Button>
      <Button
        icon={<GraduationCap size={15} />}
        loading={loading("request_coaching")}
        disabled={busy}
        onClick={() => run("request_coaching")}
      >
        {t("controls.coaching")}
      </Button>
      <Button
        icon={<ListChecks size={15} />}
        loading={loading("request_action_items")}
        disabled={busy}
        onClick={() => run("request_action_items")}
      >
        {t("controls.actionItems")}
      </Button>
      <Button
        icon={<ClipboardList size={15} />}
        loading={loading("final_summary")}
        disabled={busy}
        onClick={() => run("final_summary")}
      >
        {t("controls.finalSummary")}
      </Button>

      <a
        href={meetingId != null ? withKey(`/api/meeting/${meetingId}/export`) : undefined}
        aria-disabled={meetingId == null}
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
          meetingId != null
            ? "bg-gray-800 text-gray-100 hover:bg-gray-700"
            : "pointer-events-none bg-gray-900 text-gray-600"
        }`}
      >
        <Download size={15} /> {t("controls.exportAta")}
      </a>

      <Button icon={<Eye size={15} />} disabled={meetingId == null} onClick={onShowAta}>
        {t("controls.viewAta")}
      </Button>

      <Button
        icon={<Upload size={15} />}
        loading={sendingNotion}
        disabled={meetingId == null}
        onClick={sendToNotion}
        title={t("controls.notionTitle")}
      >
        {t("controls.notion")}
      </Button>
    </div>
  );
}
