import { useCallback, useEffect, useState } from "react";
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
      .catch(() => setError("Não foi possível carregar a configuração."));
  }, [setError]);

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
      setToast("Configuração salva!");
      load();
    } catch {
      setError("Falha ao salvar a configuração.");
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
      setTestResult(d.ok ? `OK — resposta: "${d.sample}"` : `Erro: ${d.error}`);
    } catch {
      setTestResult("Erro ao testar a conexão.");
    } finally {
      setTesting(false);
    }
  };

  const testAudio = async () => {
    await save();
    const r = await authFetch("/api/audio/test-output", { method: "POST" });
    const d = await r.json();
    if (d.ok) setToast("Tom enviado ao dispositivo de saída.");
    else setError(`Saída de áudio indisponível: ${d.error ?? "sem hardware"}.`);
  };

  if (!cfg) return <p className="p-6 text-sm text-gray-400">Carregando configuração…</p>;

  const provider = String(form.provider);
  const isTeams = form.meeting_connector === "teams_bot";

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      {/* LLM */}
      <Card title="Modelo de IA (LLM)" icon={<Cpu size={14} />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Provedor">
            <Select value={provider} onChange={(e) => set("provider", e.target.value)}>
              <option value="anthropic">Anthropic (Claude)</option>
              <option value="openai">OpenAI (GPT)</option>
              <option value="openai_compatible">OpenAI Compatible (Ollama, LM Studio, vLLM, proxy)</option>
            </Select>
          </Field>
          <Field label="Modelo">
            <Input value={String(form.model ?? "")} onChange={(e) => set("model", e.target.value)} />
          </Field>
          <Field
            label="Base URL"
            hint={
              provider === "openai_compatible"
                ? "Obrigatório p/ OpenAI Compatible (ex.: http://localhost:11434/v1)"
                : "Opcional: proxy / endpoint self-hosted"
            }
          >
            <Input
              value={String(form.base_url ?? "")}
              placeholder="https://api.exemplo/v1"
              onChange={(e) => set("base_url", e.target.value)}
            />
          </Field>
          <Field
            label="API key"
            hint={
              provider === "anthropic"
                ? cfg.llm.anthropic_api_key.configured
                  ? `configurada (${cfg.llm.anthropic_api_key.hint})`
                  : "não configurada"
                : cfg.llm.openai_api_key.configured
                  ? `configurada (${cfg.llm.openai_api_key.hint})`
                  : "não configurada (servidores locais podem não exigir)"
            }
          >
            <Input
              type="password"
              placeholder="•••• (deixe em branco para manter)"
              onChange={(e) =>
                set(provider === "anthropic" ? "anthropic_api_key" : "openai_api_key", e.target.value)
              }
            />
          </Field>
          <Field label="Temperatura">
            <Input
              type="number"
              step="0.1"
              min="0"
              max="2"
              value={String(form.temperature ?? "")}
              onChange={(e) => set("temperature", parseFloat(e.target.value))}
            />
          </Field>
          <Field label="Máx. tokens">
            <Input
              type="number"
              value={String(form.max_tokens ?? "")}
              onChange={(e) => set("max_tokens", parseInt(e.target.value, 10))}
            />
          </Field>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <Button icon={<PlugZap size={15} />} loading={testing} onClick={testLlm}>
            Salvar e testar conexão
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
      <Card title="Transcrição (Whisper)" icon={<Mic2 size={14} />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Modelo">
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
          <Field label="Dispositivo de processamento">
            <Select
              value={String(form.whisper_device)}
              onChange={(e) => set("whisper_device", e.target.value)}
            >
              <option value="cpu">CPU</option>
              <option value="cuda">CUDA (GPU)</option>
            </Select>
          </Field>
          <Field label="Idioma" hint="vazio = detecção automática">
            <Input
              value={String(form.whisper_language ?? "")}
              placeholder="pt, en, es…"
              onChange={(e) => set("whisper_language", e.target.value)}
            />
          </Field>
        </div>
      </Card>

      {/* Reunião / conector */}
      <Card title="Reunião — como a IA entra e ouve" icon={<Video size={14} />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="Conector"
            hint={
              isTeams
                ? "Bot oficial do Teams via Azure (entra/sai; mídia ao vivo exige app-hosted media)"
                : "Áudio do sistema + cabo virtual — funciona em qualquer plataforma"
            }
          >
            <Select
              value={String(form.meeting_connector)}
              onChange={(e) => set("meeting_connector", e.target.value)}
            >
              <option value="loopback">Loopback + cabo virtual (recomendado)</option>
              <option value="teams_bot">Bot oficial do Teams (Azure)</option>
            </Select>
          </Field>
          {!isTeams && (
            <>
              <Field label="Microfone (você)" hint="vazio = padrão do sistema">
                <Select
                  value={String(form.audio_input_device ?? "")}
                  onChange={(e) => set("audio_input_device", e.target.value)}
                >
                  <option value="">Padrão</option>
                  {devices.inputs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Saída capturada (participantes)" hint="loopback do alto-falante">
                <Select
                  value={String(form.audio_loopback_device ?? "")}
                  onChange={(e) => set("audio_loopback_device", e.target.value)}
                >
                  <option value="">Padrão</option>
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
                    ? `configurado (${cfg.meeting.teams_client_secret.hint})`
                    : "não configurado"
                }
              >
                <Input
                  type="password"
                  placeholder="•••• (deixe em branco para manter)"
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
              <Field label="URL da reunião (padrão)">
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
              Entrar na reunião
            </Button>
            <Button onClick={() => send({ command: "leave_meeting" })}>Sair da reunião</Button>
          </div>
        )}
      </Card>

      {/* Voz */}
      <Card title="Voz (fala na reunião)" icon={<Volume2 size={14} />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="TTS habilitado">
            <div className="pt-1">
              <Toggle
                checked={Boolean(form.tts_enabled)}
                onChange={(v) => set("tts_enabled", v)}
                label="TTS habilitado"
              />
            </div>
          </Field>
          <Field label="Dispositivo de saída" hint="aponte para o cabo de áudio virtual">
            <Select
              value={String(form.tts_output_device ?? "")}
              onChange={(e) => set("tts_output_device", e.target.value)}
            >
              <option value="">Padrão</option>
              {devices.outputs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Modelo Piper (.onnx)">
            <Input
              value={String(form.tts_model_path ?? "")}
              onChange={(e) => set("tts_model_path", e.target.value)}
            />
          </Field>
        </div>
        <div className="mt-3">
          <Button icon={<Volume2 size={15} />} onClick={testAudio}>
            Salvar e testar áudio
          </Button>
        </div>
      </Card>

      {/* Conexão / papel */}
      <Card title="Conexão do painel" icon={<Server size={14} />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="URL do backend" hint="vazio = mesma origem; preencha p/ monitorar um agente remoto">
            <Input
              value={backendDraft}
              placeholder="http://192.168.0.10:8000"
              onChange={(e) => setBackendDraft(e.target.value)}
            />
          </Field>
          <Field label="API key do painel" hint="se o backend exigir autenticação">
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
              setToast("Conexão atualizada — reconectando…");
            }}
          >
            Aplicar conexão
          </Button>
        </div>
      </Card>

      <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-3 border-t border-border bg-bg/80 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
        <Badge tone="sky">Aplicado ao vivo, sem reiniciar</Badge>
        <Button variant="primary" icon={<Save size={15} />} loading={saving} onClick={save}>
          Salvar configuração
        </Button>
      </div>
    </div>
  );
}
