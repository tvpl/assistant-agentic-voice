import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Cpu,
  Link2,
  Mic2,
  PlugZap,
  Save,
  Server,
  Video,
  Volume2,
} from "lucide-react";
import { authFetch } from "../api";
import { useStore } from "../store";
import { Badge, Button, Card, Field, Input, Select, Toggle } from "./ui";

type SecretInfo = { configured: boolean; hint: string };
interface ServerConfig {
  llm: {
    provider: string;
    model: string;
    base_url: string;
    temperature: number;
    max_tokens: number;
    timeout_s: number;
    max_retries: number;
    openai_api_key: SecretInfo;
    anthropic_api_key: SecretInfo;
  };
  transcription: {
    whisper_model: string;
    whisper_device: string;
    whisper_compute_type: string;
    whisper_beam_size: number;
    whisper_language: string;
  };
  voice: { tts_enabled: boolean; tts_model_path: string; tts_output_device: string };
  audio: { input_device: string; loopback_device: string };
  meeting: {
    connector: string;
    teams_tenant_id: string;
    teams_client_id: string;
    teams_client_secret: SecretInfo;
    teams_bot_endpoint: string;
    teams_default_meeting_url: string;
  };
}

interface Devices {
  inputs: { id: string; name: string }[];
  loopbacks: { id: string; name: string }[];
  outputs: { id: string; name: string }[];
}

const WHISPER_MODELS = ["tiny", "base", "small", "medium", "large-v3"];

export function SettingsPanel({ send }: { send: (m: Record<string, unknown>) => void }) {
  const { t } = useTranslation();
  const setToast = useStore((s) => s.setToast);
  const setError = useStore((s) => s.setError);
  const backendUrl = useStore((s) => s.backendUrl);
  const setBackendUrl = useStore((s) => s.setBackendUrl);
  const apiKey = useStore((s) => s.apiKey);
  const setApiKey = useStore((s) => s.setApiKey);

  const [cfg, setCfg] = useState<ServerConfig | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [devices, setDevices] = useState<Devices>({ inputs: [], loopbacks: [], outputs: [] });
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [backendDraft, setBackendDraft] = useState(backendUrl ?? "");
  const [keyDraft, setKeyDraft] = useState(apiKey ?? "");

  const load = useCallback(() => {
    authFetch("/api/config")
      .then((r) => r.json())
      .then((d: ServerConfig) => {
        setCfg(d);
        setForm({
          provider: d.llm.provider,
          model: d.llm.model,
          base_url: d.llm.base_url,
          temperature: d.llm.temperature,
          max_tokens: d.llm.max_tokens,
          whisper_model: d.transcription.whisper_model,
          whisper_device: d.transcription.whisper_device,
          whisper_language: d.transcription.whisper_language,
          tts_enabled: d.voice.tts_enabled,
          tts_model_path: d.voice.tts_model_path,
          tts_output_device: d.voice.tts_output_device,
          audio_input_device: d.audio.input_device,
          audio_loopback_device: d.audio.loopback_device,
          meeting_connector: d.meeting.connector,
          teams_tenant_id: d.meeting.teams_tenant_id,
          teams_client_id: d.meeting.teams_client_id,
          teams_bot_endpoint: d.meeting.teams_bot_endpoint,
          teams_default_meeting_url: d.meeting.teams_default_meeting_url,
        });
      })
      .catch(() => setError(t("settings.loadFail")));
  }, [setError, t]);

  useEffect(load, [load]);
  useEffect(() => {
    authFetch("/api/audio/devices")
      .then((r) => r.json())
      .then(setDevices)
      .catch(() => undefined);
  }, []);

  const set = (k: string, v: unknown) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    setSaving(true);
    try {
      const r = await authFetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!r.ok) throw new Error();
      setToast(t("settings.saveOk"));
      load();
    } catch {
      setError(t("settings.saveFail"));
    } finally {
      setSaving(false);
    }
  };

  const testLlm = async () => {
    setTesting(true);
    setTestResult(null);
    // Garante que o teste use a config recém-editada.
    await save();
    try {
      const r = await authFetch("/api/config/test-llm", { method: "POST" });
      const d = await r.json();
      setTestResult(d.ok ? `OK — "${d.sample}"` : `${d.error}`);
    } catch {
      setTestResult(t("settings.testErr"));
    } finally {
      setTesting(false);
    }
  };

  const testAudio = async () => {
    await save();
    const r = await authFetch("/api/audio/test-output", { method: "POST" });
    const d = await r.json();
    if (d.ok) setToast(t("settings.toneSent"));
    else setError(t("settings.audioFail", { err: d.error ?? "—" }));
  };

  if (!cfg) return <p className="p-6 text-sm text-gray-400">{t("common.loading")}</p>;

  const provider = String(form.provider);
  const isTeams = form.meeting_connector === "teams_bot";

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      {/* LLM */}
      <Card title={t("settings.llm")} icon={<Cpu size={14} />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("settings.provider")}>
            <Select value={provider} onChange={(e) => set("provider", e.target.value)}>
              <option value="anthropic">Anthropic (Claude)</option>
              <option value="openai">OpenAI (GPT)</option>
              <option value="openai_compatible">OpenAI Compatible (Ollama, LM Studio, vLLM, proxy)</option>
            </Select>
          </Field>
          <Field label={t("settings.model")}>
            <Input value={String(form.model ?? "")} onChange={(e) => set("model", e.target.value)} />
          </Field>
          <Field
            label={t("settings.baseUrl")}
            hint={provider === "openai_compatible" ? t("settings.baseUrlHintCompat") : t("settings.baseUrlHint")}
          >
            <Input
              value={String(form.base_url ?? "")}
              placeholder="https://api.exemplo/v1"
              onChange={(e) => set("base_url", e.target.value)}
            />
          </Field>
          <Field
            label={t("settings.apiKey")}
            hint={
              provider === "anthropic"
                ? cfg.llm.anthropic_api_key.configured
                  ? t("settings.keyConfigured", { hint: cfg.llm.anthropic_api_key.hint })
                  : t("settings.keyNot")
                : cfg.llm.openai_api_key.configured
                  ? t("settings.keyConfigured", { hint: cfg.llm.openai_api_key.hint })
                  : t("settings.keyNotLocal")
            }
          >
            <Input
              type="password"
              placeholder={t("settings.keepBlank")}
              onChange={(e) =>
                set(provider === "anthropic" ? "anthropic_api_key" : "openai_api_key", e.target.value)
              }
            />
          </Field>
          <Field label={t("settings.temperature")}>
            <Input
              type="number"
              step="0.1"
              min="0"
              max="2"
              value={String(form.temperature ?? "")}
              onChange={(e) => set("temperature", parseFloat(e.target.value))}
            />
          </Field>
          <Field label={t("settings.maxTokens")}>
            <Input
              type="number"
              value={String(form.max_tokens ?? "")}
              onChange={(e) => set("max_tokens", parseInt(e.target.value, 10))}
            />
          </Field>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <Button icon={<PlugZap size={15} />} loading={testing} onClick={testLlm}>
            {t("settings.testConn")}
          </Button>
          {testResult && (
            <span
              className={
                testResult.startsWith("OK") ? "text-sm text-emerald-300" : "text-sm text-red-300"
              }
            >
              {testResult}
            </span>
          )}
        </div>
      </Card>

      {/* Transcrição */}
      <Card title={t("settings.transcription")} icon={<Mic2 size={14} />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("settings.model")}>
            <Select
              value={String(form.whisper_model)}
              onChange={(e) => set("whisper_model", e.target.value)}
            >
              {WHISPER_MODELS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("settings.procDevice")}>
            <Select
              value={String(form.whisper_device)}
              onChange={(e) => set("whisper_device", e.target.value)}
            >
              <option value="cpu">CPU</option>
              <option value="cuda">CUDA (GPU)</option>
            </Select>
          </Field>
          <Field label={t("settings.language")} hint={t("settings.langAuto")}>
            <Input
              value={String(form.whisper_language ?? "")}
              placeholder="pt, en, es…"
              onChange={(e) => set("whisper_language", e.target.value)}
            />
          </Field>
        </div>
      </Card>

      {/* Reunião / conector */}
      <Card title={t("settings.meeting")} icon={<Video size={14} />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label={t("settings.connector")}
            hint={isTeams ? t("settings.connectorTeamsHint") : t("settings.connectorLoopHint")}
          >
            <Select
              value={String(form.meeting_connector)}
              onChange={(e) => set("meeting_connector", e.target.value)}
            >
              <option value="loopback">{t("settings.connectorLoop")}</option>
              <option value="teams_bot">{t("settings.connectorTeams")}</option>
            </Select>
          </Field>
          {!isTeams && (
            <>
              <Field label={t("settings.mic")} hint={t("settings.micHint")}>
                <Select
                  value={String(form.audio_input_device ?? "")}
                  onChange={(e) => set("audio_input_device", e.target.value)}
                >
                  <option value="">{t("settings.default")}</option>
                  {devices.inputs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("settings.sysOut")} hint={t("settings.sysOutHint")}>
                <Select
                  value={String(form.audio_loopback_device ?? "")}
                  onChange={(e) => set("audio_loopback_device", e.target.value)}
                >
                  <option value="">{t("settings.default")}</option>
                  {devices.loopbacks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </>
          )}
          {isTeams && (
            <>
              <Field label="Azure Tenant ID">
                <Input
                  value={String(form.teams_tenant_id ?? "")}
                  onChange={(e) => set("teams_tenant_id", e.target.value)}
                />
              </Field>
              <Field label="Client ID (App)">
                <Input
                  value={String(form.teams_client_id ?? "")}
                  onChange={(e) => set("teams_client_id", e.target.value)}
                />
              </Field>
              <Field
                label="Client Secret"
                hint={
                  cfg.meeting.teams_client_secret.configured
                    ? t("settings.keyConfigured", { hint: cfg.meeting.teams_client_secret.hint })
                    : t("settings.keyNot")
                }
              >
                <Input
                  type="password"
                  placeholder={t("settings.keepBlank")}
                  onChange={(e) => set("teams_client_secret", e.target.value)}
                />
              </Field>
              <Field label="Bot callback endpoint">
                <Input
                  value={String(form.teams_bot_endpoint ?? "")}
                  placeholder="https://seu-bot/api/calls"
                  onChange={(e) => set("teams_bot_endpoint", e.target.value)}
                />
              </Field>
              <Field label="URL (Teams)">
                <Input
                  value={String(form.teams_default_meeting_url ?? "")}
                  placeholder="https://teams.microsoft.com/l/meetup-join/…"
                  onChange={(e) => set("teams_default_meeting_url", e.target.value)}
                />
              </Field>
            </>
          )}
        </div>
        {isTeams && (
          <div className="mt-3 flex gap-2">
            <Button
              variant="success"
              onClick={() =>
                send({ command: "join_meeting", url: form.teams_default_meeting_url })
              }
            >
              {t("settings.join")}
            </Button>
            <Button onClick={() => send({ command: "leave_meeting" })}>{t("settings.leave")}</Button>
          </div>
        )}
      </Card>

      {/* Voz */}
      <Card title={t("settings.voice")} icon={<Volume2 size={14} />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("settings.ttsEnabled")}>
            <div className="pt-1">
              <Toggle
                checked={Boolean(form.tts_enabled)}
                onChange={(v) => set("tts_enabled", v)}
                label={t("settings.ttsEnabled")}
              />
            </div>
          </Field>
          <Field label={t("settings.outDevice")} hint={t("settings.outDeviceHint")}>
            <Select
              value={String(form.tts_output_device ?? "")}
              onChange={(e) => set("tts_output_device", e.target.value)}
            >
              <option value="">{t("settings.default")}</option>
              {devices.outputs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("settings.piperModel")}>
            <Input
              value={String(form.tts_model_path ?? "")}
              onChange={(e) => set("tts_model_path", e.target.value)}
            />
          </Field>
        </div>
        <div className="mt-3">
          <Button icon={<Volume2 size={15} />} onClick={testAudio}>
            {t("settings.testAudio")}
          </Button>
        </div>
      </Card>

      {/* Conexão / papel */}
      <Card title={t("settings.connection")} icon={<Server size={14} />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("settings.backendUrl")} hint={t("settings.backendUrlHint")}>
            <Input
              value={backendDraft}
              placeholder="http://192.168.0.10:8000"
              onChange={(e) => setBackendDraft(e.target.value)}
            />
          </Field>
          <Field label={t("settings.panelKey")} hint={t("settings.panelKeyHint")}>
            <Input
              type="password"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
            />
          </Field>
        </div>
        <div className="mt-3">
          <Button
            icon={<Link2 size={15} />}
            onClick={() => {
              setBackendUrl(backendDraft || null);
              setApiKey(keyDraft.trim() || null);
              setToast(t("settings.connUpdated"));
            }}
          >
            {t("settings.applyConn")}
          </Button>
        </div>
      </Card>

      <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-3 border-t border-border bg-bg/80 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
        <Badge tone="sky">{t("settings.liveBadge")}</Badge>
        <Button variant="primary" icon={<Save size={15} />} loading={saving} onClick={save}>
          {t("settings.saveCfg")}
        </Button>
      </div>
    </div>
  );
}
