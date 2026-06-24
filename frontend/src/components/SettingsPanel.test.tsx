// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import "../i18n";
import { SettingsPanel } from "./SettingsPanel";

const config = {
  llm: {
    provider: "anthropic",
    model: "claude-opus-4-8",
    base_url: "",
    temperature: 0.4,
    max_tokens: 1500,
    timeout_s: 60,
    max_retries: 2,
    openai_api_key: { configured: false, hint: "" },
    anthropic_api_key: { configured: true, hint: "…1234" },
  },
  transcription: {
    whisper_model: "small",
    whisper_device: "cpu",
    whisper_compute_type: "int8",
    whisper_beam_size: 1,
    whisper_language: "",
  },
  voice: { tts_enabled: true, tts_model_path: "voice.onnx", tts_output_device: "" },
  audio: { input_device: "", loopback_device: "" },
  meeting: {
    connector: "loopback",
    teams_tenant_id: "",
    teams_client_id: "",
    teams_client_secret: { configured: false, hint: "" },
    teams_bot_endpoint: "",
    teams_default_meeting_url: "",
  },
};

afterEach(cleanup);

describe("SettingsPanel", () => {
  it("carrega a config e mostra as seções (inclui OpenAI Compatible)", async () => {
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      const body = String(input).includes("/api/audio/devices")
        ? { inputs: [], loopbacks: [], outputs: [] }
        : config;
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(body),
        text: () => Promise.resolve(""),
      } as Response);
    }) as unknown as typeof fetch;

    render(<SettingsPanel send={() => undefined} />);

    await waitFor(() => expect(screen.getByText("Modelo de IA (LLM)")).toBeTruthy());
    expect(screen.getByText(/OpenAI Compatible/)).toBeTruthy();
    expect(screen.getByText(/Reunião — como a IA entra e ouve/)).toBeTruthy();
    expect(screen.getByText(/configurada \(…1234\)/)).toBeTruthy();
  });
});
