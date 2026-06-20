import { useEffect, useState } from "react";
import { StatusBar } from "./components/StatusBar";
import { ModeSelector } from "./components/ModeSelector";
import { Controls } from "./components/Controls";
import { Transcript } from "./components/Transcript";
import {
  FinalSummary,
  Insights,
  Interventions,
  Questions,
  Summary,
} from "./components/Panels";
import { CoachingPanel, ScorePanel, SentimentBar } from "./components/Analysis";
import { Dashboard } from "./components/Dashboard";
import { Chat } from "./components/Chat";
import { VoicePanel } from "./components/VoicePanel";
import { useMeetingSocket } from "./ws";
import { useStore } from "./store";

type Tab = "live" | "dashboard";

export default function App() {
  const { send } = useMeetingSocket();
  const error = useStore((s) => s.error);
  const clearError = useStore((s) => s.clearError);
  const [aiName, setAiName] = useState("AI Meeting Agent");
  const [model, setModel] = useState<{ provider: string; model: string } | null>(null);
  const [tab, setTab] = useState<Tab>("live");

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        if (d.ai_name) setAiName(d.ai_name);
        if (d.provider) setModel({ provider: d.provider, model: d.model });
      })
      .catch(() => {});
  }, []);

  // Auto-dismiss do toast de erro após alguns segundos.
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(clearError, 6000);
    return () => clearTimeout(t);
  }, [error, clearError]);

  return (
    <div className="flex h-screen flex-col">
      <StatusBar aiName={aiName} model={model} />

      <div className="flex gap-1 border-b border-gray-800 px-5 pt-2">
        {(["live", "dashboard"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-t-lg px-4 py-1.5 text-sm ${
              tab === t
                ? "bg-gray-800 text-white"
                : "text-gray-400 hover:text-gray-200"
            }`}
          >
            {t === "live" ? "Reunião ao vivo" : "Dashboard executivo"}
          </button>
        ))}
      </div>

      {tab === "dashboard" ? (
        <main className="flex-1 overflow-y-auto">
          <Dashboard />
        </main>
      ) : (
        <>
          <div className="flex items-center justify-between gap-4 border-b border-gray-800 px-5 py-2.5">
            <ModeSelector send={send} />
            <Controls send={send} />
          </div>

          {error && (
            <div className="flex items-center justify-between gap-4 bg-red-950 px-5 py-1.5 text-sm text-red-300">
              <span>⚠ {error}</span>
              <button
                onClick={clearError}
                aria-label="Fechar aviso"
                className="rounded px-2 text-red-200 hover:bg-red-900"
              >
                ✕
              </button>
            </div>
          )}

          <main className="grid flex-1 grid-cols-1 gap-4 overflow-hidden p-4 lg:grid-cols-3">
            <section className="flex flex-col overflow-hidden lg:col-span-1">
              <Transcript send={send} />
            </section>

            <section className="space-y-4 overflow-y-auto lg:col-span-1">
              <SentimentBar />
              <Summary />
              <Interventions />
              <Insights />
              <ScorePanel />
              <Questions send={send} />
              <CoachingPanel />
              <FinalSummary />
            </section>

            <section className="space-y-4 overflow-y-auto lg:col-span-1">
              <VoicePanel send={send} />
              <div className="h-[60vh]">
                <Chat send={send} />
              </div>
            </section>
          </main>
        </>
      )}
    </div>
  );
}
