import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { StatusBar } from "./components/StatusBar";
import { ModeSelector } from "./components/ModeSelector";
import { Controls } from "./components/Controls";
import { Transcript } from "./components/Transcript";
import {
  ActionItems,
  FinalSummary,
  Insights,
  Interventions,
  Questions,
  Summary,
} from "./components/Panels";
import { CoachingPanel, ScorePanel, SentimentBar } from "./components/Analysis";
import { Chat } from "./components/Chat";
import { VoicePanel } from "./components/VoicePanel";
import { ConsentBanner } from "./components/ConsentBanner";
import { Spinner } from "./components/ui";
import { useMeetingSocket } from "./ws";
import { useStore } from "./store";
import { authFetch } from "./api";

// Code-split: telas pesadas (recharts/react-markdown/config) só carregam ao abrir.
const AtaModal = lazy(() =>
  import("./components/AtaModal").then((m) => ({ default: m.AtaModal }))
);
const SettingsPanel = lazy(() =>
  import("./components/SettingsPanel").then((m) => ({ default: m.SettingsPanel }))
);
const Dashboard = lazy(() =>
  import("./components/Dashboard").then((m) => ({ default: m.Dashboard }))
);
const KnowledgePanel = lazy(() =>
  import("./components/KnowledgePanel").then((m) => ({ default: m.KnowledgePanel }))
);

function Loading() {
  return (
    <div className="flex items-center justify-center gap-2 p-10 text-sm text-gray-400">
      <Spinner /> Carregando…
    </div>
  );
}

type Tab = "live" | "dashboard" | "kb" | "settings";
const TABS: { id: Tab; label: string }[] = [
  { id: "live", label: "Reunião ao vivo" },
  { id: "dashboard", label: "Dashboard executivo" },
  { id: "kb", label: "Conhecimento" },
  { id: "settings", label: "Configurações" },
];

export default function App() {
  const { send } = useMeetingSocket();
  const error = useStore((s) => s.error);
  const clearError = useStore((s) => s.clearError);
  const toast = useStore((s) => s.toast);
  const clearToast = useStore((s) => s.clearToast);
  const setMeetingId = useStore((s) => s.setMeetingId);
  const role = useStore((s) => s.role);
  const theme = useStore((s) => s.theme);
  const backoffice = role === "backoffice";
  const [aiName, setAiName] = useState("AI Meeting Agent");
  const [model, setModel] = useState<{ provider: string; model: string } | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [tab, setTab] = useState<Tab>("live");
  const [ataOpen, setAtaOpen] = useState(false);

  const loadHealth = useCallback(() => {
    setHealthError(false);
    authFetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        if (d.ai_name) setAiName(d.ai_name);
        if (d.provider) setModel({ provider: d.provider, model: d.model });
        if (typeof d.meeting_id === "number") setMeetingId(d.meeting_id);
      })
      .catch(() => setHealthError(true));
  }, [setMeetingId]);

  useEffect(loadHealth, [loadHealth]);

  // Aplica o tema (claro/escuro) no elemento raiz.
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Auto-dismiss dos avisos.
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(clearError, 6000);
    return () => clearTimeout(t);
  }, [error, clearError]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(clearToast, 3000);
    return () => clearTimeout(t);
  }, [toast, clearToast]);

  return (
    <div className="flex h-screen flex-col">
      <StatusBar aiName={aiName} model={model} />
      <ConsentBanner />

      {healthError && (
        <div className="flex items-center justify-between gap-4 bg-amber-950 px-5 py-1.5 text-sm text-amber-200">
          <span className="flex items-center gap-2">
            <AlertTriangle size={14} /> Não foi possível conectar ao servidor.
          </span>
          <button
            onClick={loadHealth}
            className="rounded bg-amber-900 px-2 py-0.5 text-xs hover:bg-amber-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            Tentar de novo
          </button>
        </div>
      )}

      <div
        role="tablist"
        aria-label="Seções"
        className="flex gap-1 border-b border-gray-800 px-5 pt-2"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-t-lg px-4 py-1.5 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              tab === t.id
                ? "bg-gray-800 text-white"
                : "text-gray-300 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Toasts (erro + sucesso) */}
      {error && (
        <div className="flex animate-fade-in items-center justify-between gap-4 bg-red-950 px-5 py-1.5 text-sm text-red-200">
          <span className="flex items-center gap-2">
            <AlertTriangle size={14} /> {error}
          </span>
          <button
            onClick={clearError}
            aria-label="Fechar aviso"
            className="rounded px-2 text-red-200 hover:bg-red-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <X size={14} />
          </button>
        </div>
      )}
      {toast && (
        <div className="flex animate-fade-in items-center gap-2 bg-emerald-950 px-5 py-1.5 text-sm text-emerald-200">
          <CheckCircle2 size={14} /> {toast}
        </div>
      )}

      {tab === "dashboard" ? (
        <main className="flex-1 overflow-y-auto">
          <Suspense fallback={<Loading />}>
            <Dashboard />
          </Suspense>
        </main>
      ) : tab === "kb" ? (
        <main className="flex-1 overflow-y-auto">
          <Suspense fallback={<Loading />}>
            <KnowledgePanel />
          </Suspense>
        </main>
      ) : tab === "settings" ? (
        <main className="flex-1 overflow-y-auto">
          <Suspense fallback={<Loading />}>
            <SettingsPanel send={send} />
          </Suspense>
        </main>
      ) : (
        <>
          {/* Controles locais (captura/voz/modo) só fazem sentido no papel "cliente".
              No backoffice, o painel apenas monitora um agente (remoto). */}
          {!backoffice && (
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-5 py-2.5">
              <ModeSelector send={send} />
              <Controls send={send} onShowAta={() => setAtaOpen(true)} />
            </div>
          )}
          {backoffice && (
            <div className="flex items-center gap-2 border-b border-border bg-purple-500/10 px-5 py-2 text-xs text-purple-200">
              Modo Backoffice — monitorando um agente. Controles de captura/voz ficam na
              máquina que participa da reunião (papel “Cliente”).
            </div>
          )}

          <main className="grid flex-1 grid-cols-1 gap-4 overflow-hidden p-4 md:grid-cols-2 lg:grid-cols-3">
            <section className="flex flex-col overflow-hidden">
              <Transcript send={send} />
            </section>

            <section className="space-y-4 overflow-y-auto">
              <SentimentBar />
              <Summary />
              <Interventions />
              <Insights />
              <ActionItems />
              <ScorePanel />
              <Questions send={send} />
              <CoachingPanel />
              <FinalSummary />
            </section>

            <section className="space-y-4 overflow-y-auto md:col-span-2 lg:col-span-1">
              {!backoffice && <VoicePanel send={send} />}
              <div className="h-[60vh]">
                <Chat send={send} />
              </div>
            </section>
          </main>
        </>
      )}

      {ataOpen && (
        <Suspense fallback={null}>
          <AtaModal onClose={() => setAtaOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
