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
import { Chat } from "./components/Chat";
import { VoicePanel } from "./components/VoicePanel";
import { useMeetingSocket } from "./ws";
import { useStore } from "./store";

export default function App() {
  const { send } = useMeetingSocket();
  const error = useStore((s) => s.error);
  const [aiName, setAiName] = useState("AI Meeting Agent");

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => d.ai_name && setAiName(d.ai_name))
      .catch(() => {});
  }, []);

  return (
    <div className="flex h-screen flex-col">
      <StatusBar aiName={aiName} />

      <div className="flex items-center justify-between gap-4 border-b border-gray-800 px-5 py-2.5">
        <ModeSelector send={send} />
        <Controls send={send} />
      </div>

      {error && (
        <div className="bg-red-950 px-5 py-1.5 text-sm text-red-300">⚠ {error}</div>
      )}

      <main className="grid flex-1 grid-cols-1 gap-4 overflow-hidden p-4 lg:grid-cols-3">
        <section className="flex flex-col overflow-hidden lg:col-span-1">
          <Transcript send={send} />
        </section>

        <section className="space-y-4 overflow-y-auto lg:col-span-1">
          <Summary />
          <Interventions />
          <Insights />
          <Questions send={send} />
          <FinalSummary />
        </section>

        <section className="space-y-4 overflow-y-auto lg:col-span-1">
          <VoicePanel send={send} />
          <div className="h-[60vh]">
            <Chat send={send} />
          </div>
        </section>
      </main>
    </div>
  );
}
