import { useTranslation } from "react-i18next";
import { Headphones, Moon, Radio, Sun } from "lucide-react";
import { useStore } from "../store";
import type { ConnStatus, Role } from "../store";
import type { AIState } from "../types";
import { LANGS, setLang } from "../i18n";
import { cx } from "./ui";

const STATE_COLOR: Record<AIState, string> = {
  idle: "bg-gray-500",
  listening: "bg-emerald-500",
  processing: "bg-amber-500",
  speaking: "bg-sky-500",
  waiting: "bg-purple-500",
};

const ROLES: { id: Role; icon: typeof Radio }[] = [
  { id: "client", icon: Radio },
  { id: "backoffice", icon: Headphones },
];

const CONN_CLS: Record<ConnStatus, string> = {
  connecting: "bg-amber-500/15 text-amber-300",
  connected: "bg-emerald-500/15 text-emerald-300",
  reconnecting: "bg-amber-500/15 text-amber-300",
  offline: "bg-red-500/15 text-red-300",
};

export function StatusBar({
  aiName,
  model,
}: {
  aiName: string;
  model?: { provider: string; model: string } | null;
}) {
  const { t, i18n } = useTranslation();
  const connStatus = useStore((s) => s.connStatus);
  const state = useStore((s) => s.state);
  const mode = useStore((s) => s.mode);
  const role = useStore((s) => s.role);
  const setRole = useStore((s) => s.setRole);
  const backendUrl = useStore((s) => s.backendUrl);
  const capturing = useStore((s) => s.capturing);
  const connectorStatus = useStore((s) => s.connectorStatus);
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);

  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/60 px-5 py-3 backdrop-blur">
      <div className="flex items-center gap-3">
        <span className="text-lg font-semibold tracking-tight">{aiName}</span>
        <span className="hidden text-xs text-gray-400 sm:inline">{t("app.subtitle")}</span>
        {model && (
          <span
            className="max-w-[40vw] truncate rounded-md bg-white/10 px-2 py-0.5 text-xs text-gray-300"
            title={`${t("settings.provider")}: ${model.provider}`}
          >
            {model.provider} · {model.model}
          </span>
        )}
        {backendUrl && (
          <span className="rounded-md bg-purple-500/15 px-2 py-0.5 text-xs text-purple-200" title={backendUrl}>
            {t("status.remote")}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3 text-sm">
        <div role="tablist" aria-label="role" className="flex rounded-lg bg-white/5 p-0.5">
          {ROLES.map((r) => {
            const Icon = r.icon;
            return (
              <button
                key={r.id}
                role="tab"
                aria-selected={role === r.id}
                onClick={() => setRole(r.id)}
                className={cx(
                  "flex items-center gap-1 rounded-md px-2 py-1 text-xs transition",
                  role === r.id ? "bg-brand text-white" : "text-gray-400 hover:text-gray-200"
                )}
              >
                <Icon size={13} /> {t(`status.role.${r.id}`)}
              </button>
            );
          })}
        </div>

        {(capturing || connectorStatus) && (
          <span
            className={cx(
              "hidden max-w-[28vw] truncate rounded-md px-2 py-0.5 text-xs lg:inline",
              capturing ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-gray-300"
            )}
            title={connectorStatus ?? undefined}
          >
            {capturing ? t("status.inMeeting") : t("status.connector")}
          </span>
        )}
        <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-xs text-sky-200">
          {t(`mode.${mode}`)}
        </span>
        <span className="flex items-center gap-2" aria-live="polite">
          <span
            className={cx(
              "h-2.5 w-2.5 rounded-full",
              STATE_COLOR[state],
              (state === "processing" || state === "speaking") && "animate-pulse"
            )}
          />
          <span className="text-gray-200">{t(`status.state.${state}`)}</span>
        </span>
        <span className={cx("rounded-md px-2 py-0.5 text-xs", CONN_CLS[connStatus])} role="status">
          {t(`status.conn.${connStatus}`)}
        </span>

        <select
          aria-label="language"
          value={i18n.language}
          onChange={(e) => setLang(e.target.value)}
          className="rounded-md border border-border bg-white/5 px-1.5 py-1 text-xs text-gray-200 outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {LANGS.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </select>

        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label={theme === "dark" ? t("status.themeLight") : t("status.themeDark")}
          title={theme === "dark" ? t("status.themeLight") : t("status.themeDark")}
          className="rounded-md p-1 text-gray-400 transition hover:bg-white/10 hover:text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>
    </header>
  );
}
