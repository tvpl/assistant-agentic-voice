# AGENTE.md — guia para IA/dev mexer neste repositório

Este arquivo dá a um agente (ou pessoa) o **contexto mínimo para achar as coisas e
mudar com segurança**. Leia-o antes de editar. Para a visão de produto/uso, veja o
[`README.md`](README.md).

> Regra de ouro: **reuse** o que já existe (engine, tools, design system, store).
> Quase toda mudança é "mais um comando + um evento + um painel", seguindo padrões
> já estabelecidos. Não reescreva camadas.

---

## 1. O que é

Assistente agêntica de voz para reuniões. Backend **FastAPI + WebSocket** (Python
3.11) e painel **React + TypeScript + Vite + Tailwind + Zustand**. A IA escuta
(captura local), transcreve (faster-whisper), analisa (LLM Anthropic, OpenAI **ou**
OpenAI-compatible, agnóstico) e pode falar (Piper TTS, com autorização). O **backend é o
"cliente"** que roda na máquina da reunião; o painel pode ser **client** (participa) ou
**backoffice** (monitora um agente remoto via URL configurável).

## 2. Comandos do dia a dia

```bash
# Backend (cwd: backend/)
pip install -e ".[dev]"        # núcleo + testes. Extras: audio | memory | voice | integrations
ruff check .                   # lint (config em pyproject.toml: select F,E9)
pytest                         # testes
uvicorn app.main:app --reload --port 8000
meeting-agent                  # app local de um comando (serve a SPA + abre o navegador)

# Frontend (cwd: frontend/)
npm install
npm run lint                   # eslint (flat config: eslint.config.js)
npm test                       # vitest (node p/ store; jsdom p/ componentes via pragma)
npm run build                  # tsc -b + vite build (checagem de tipos)
npm run dev                    # http://localhost:5173 (proxy /api e /ws -> :8000)
```

CI roda os 5 acima em `.github/workflows/ci.yml`. **Mantenha tudo verde antes de commitar.**

## 3. Fluxo de dados (ponta a ponta)

```
áudio (audio/capture.py, threads) → VAD (audio/vad.py) → STT (stt/whisper_stt.py)
  → engine.on_transcription(speaker, text, is_final)
      parcial → emit "transcript_partial"
      final   → add_segment() → persiste (memory.add_segment) + emit "transcript"
  → loop rotativo (_rolling_loop) ou comando do painel
      → tools.* (LLM via generate_json/complete) → schemas.coerce → emit evento
  → ConnectionManager.broadcast(evento) → WebSocket → ws.ts → store.applyEvent → componentes
```

Comando do painel (sentido inverso): componente chama `send({command,...})` →
`ws.ts` (anexa `id`) → `main.handle_command` → método do `MeetingEngine`.

## 4. Mapa do repositório (arquivos e funções-chave)

### Backend (`backend/app/`)
| Arquivo | O que tem | Funções/símbolos-chave |
|---|---|---|
| `main.py` | FastAPI: rotas REST, WebSocket, dispatch de comandos, auth/rate-limit, lifespan, **serve a SPA** (`frontend/dist`) | `handle_command`, `websocket_endpoint`, `api_key_middleware`, `_render_ata_markdown`, `start_capture`/`stop_capture`, `get_config`/`update_config`/`test_llm`, `audio_devices`, `ConnectionManager` |
| `config.py` | `Settings` (env/`.env`) e `Persona`/`Behavior`/`ModelConfig` (YAML). `ModelConfig.provider` ∈ {anthropic, openai, openai_compatible} + `base_url` | `get_settings`, `get_persona`, `load_persona` |
| `config_store.py` | **config em runtime**: JSON (`data/config.json`) sobreposto ao `.env`, aplicado sem reiniciar; mascara segredos | `build_runtime_settings`, `load_overrides`/`merge_overrides`/`write_overrides`, `public_config`, `ConfigPatch` |
| `cli.py` | App local de um comando: sobe uvicorn + abre o navegador | `main` (console-script `meeting-agent`) |
| `meeting/` | **conector de reunião plugável** (escolhido por `meeting_connector`) | `build_connector`, `MeetingConnector`, `LoopbackConnector` (áudio do sistema+TTS), `TeamsBotConnector` (Graph join/leave, degrada) |
| `audio/devices.py` | enumeração + teste de dispositivos (import tardio) | `list_devices`, `play_test_tone` |
| `modes.py` | enums | `Mode` (silent/copilot/participant/auto), `AIState` (idle/listening/processing/speaking/waiting) |
| `logging_config.py` | logging estruturado | `get_logger`, `setup_logging` |
| `ratelimit.py` | rate limit por conexão | `TokenBucket.allow()` |
| `agent/engine.py` | **coração**: estado da reunião + orquestração | `MeetingEngine`, `add_segment`, `on_transcription`, `make_*`, `chat`/`chat_stream`, `agent_turn`, `propose_speech`/`authorize_speech`, `check_intervention`, `_rolling_loop`, `reset_for_new_meeting`, `usage_metrics`, `_lock` |
| `agent/tools.py` | prompts de análise + specs do agente | `summarize`, `generate_questions`, `identify_risks`, `final_summary`, `analyze_sentiment`, `meeting_score`, `coaching_feedback`, `extract_action_items`, `tool_specs` |
| `agent/prompts.py` | system prompt a partir da persona | `build_system_prompt` |
| `agent/schemas.py` | validação pydantic das saídas das tools | `coerce`, `SummaryOut`, `InsightsOut`, `ActionItemsOut`, … |
| `llm/base.py` | **contrato** + resiliência + métricas + custo | `LLMProvider` (`complete`/`_complete_once`/`stream`/`generate_json`/`metrics`), `_try_parse`, `estimate_cost`, `PRICING`, `Usage`, `Message`, `ToolSpec`, `ToolCall` |
| `llm/__init__.py` | fábrica de provedor | `build_provider` |
| `llm/anthropic_provider.py`, `llm/openai_provider.py` | implementam `_complete_once` + `stream` | — |
| `memory/store.py` | SQLite + índice vetorial + busca híbrida | `MemoryStore` (`start_meeting`, `save_note`, `add_segment`, `segments_for_meeting`, `add_documents`, `list_documents`, `delete_document`, `search`, `aggregate_notes`, `notes_for_meeting`), `_VectorIndex`, `_NullVector` |
| `memory/ingest.py` | leitura + chunking | `read_text`, `chunk`, `ingest_paths` |
| `stt/whisper_stt.py` | faster-whisper (lazy) | `WhisperTranscriber.transcribe_array` |
| `tts/piper_tts.py` | Piper TTS (lazy, dry-run) | `PiperTTS.speak` |
| `audio/capture.py` | captura loopback+mic, VAD, parcial/final, gate de eco | `AudioCapture` (`start`/`run`/`mute_mic`/`_record_source`) |
| `audio/vad.py` | VAD webrtcvad + fallback RMS | `VAD.is_speech` |
| `integrations/notion_export.py` | publicar ata no Notion (lazy) | `markdown_to_blocks`, `publish_ata` |

### Frontend (`frontend/src/`)
| Arquivo | O que tem |
|---|---|
| `App.tsx` | shell: abas (`live`/`dashboard`/`kb`), banners, layout em grid, modal de ata |
| `store.ts` | Zustand: estado global + `applyEvent` (reducer de **todos** os eventos do WS); `persist` (localStorage) |
| `ws.ts` | cliente WebSocket: reconexão com backoff, heartbeat, fila de envio, status |
| `api.ts` | `authFetch` (header X-API-Key) e `withKey` (query p/ downloads) |
| `types.ts` | contratos TS: `ServerEvent` (união discriminada), modelos de dados |
| `components/ui.tsx` | **design system**: `Card`, `Button`, `Badge`, `Spinner`, `Input`, `Select`, `Textarea`, `Toggle`, `Field`, `EmptyState`, `Modal` (focus-trap), `cx` |
| `i18n.ts` | i18next (PT/EN/ES), `setLang`, `LANGS`; idioma em localStorage |
| `components/Markdown.tsx` | render Markdown (react-markdown + remark-gfm) p/ chat/ata/resumos |
| `components/Charts.tsx` | gráficos do dashboard (recharts): `ScoresChart`, `SentimentTrendChart` |
| `components/SettingsPanel.tsx` | tela de Configurações (LLM/Transcrição/Reunião/Voz/Conexão) → `/api/config` |
| `components/*` | `Controls`, `ModeSelector`, `StatusBar` (papel + tema + idioma), `Transcript`, `Chat`, `VoicePanel`, `Panels`, `Analysis`, `Dashboard`, `KnowledgePanel`, `ConsentBanner`, `AtaModal` |
| `App.tsx` (lazy) | `Dashboard`/`KnowledgePanel`/`SettingsPanel`/`AtaModal` via `React.lazy` (code-split); aplica `data-theme` |
| `e2e/` | smoke test Playwright (`npm run test:e2e`); tema escuro/claro via CSS vars em `index.css` |

## 5. Referências rápidas

### Comandos (painel → backend) — `main.handle_command`
`set_mode`, `add_segment`, `request_summary`, `request_questions`, `request_risks`,
`request_sentiment`, `request_score`, `request_coaching`, `request_action_items`,
`final_summary`, `chat` (→ `chat_stream`), `agent_turn`, `propose_speech`,
`authorize_speech`, `cancel_speech`, `start_capture`, `stop_capture`,
`join_meeting`/`leave_meeting` (conector do Teams), `save_note`,
`ping` (heartbeat, no-op).

### Eventos (backend → painel) — tratados em `store.applyEvent` / tipados em `types.ts`
`mode`, `state`, `transcript`, `transcript_partial`, `transcript_history`,
`summary`, `questions`, `insights`, `final_summary`, `chat`, `chat_delta`,
`chat_done`, `intervention`, `speech_proposal`, `speech_cancelled`, `speaking`,
`sentiment`, `score`, `coaching`, `action_items`, `capture`, `connector_status`,
`saved`, `budget_warning`, `error`.

### REST
`GET /api/health` · `GET /api/metrics` · `GET /api/persona` · `GET /api/dashboard`
· `GET|POST /api/config` · `POST /api/config/test-llm` · `GET /api/audio/devices`
· `POST /api/audio/test-output` · `POST /api/transcript/ingest` (hook de mídia externa/Teams)
· `GET /api/meeting/{id}/export`
· `POST /api/meeting/{id}/export/notion` · `GET|POST /api/kb` · `DELETE /api/kb/{id}`
· `POST /api/meeting/start` · `POST /api/meeting/end` · `WS /ws`. A SPA é servida em `/`.

### Configuração em runtime (substitui o `.env` no uso normal)
A aba **Configurações** do painel chama `GET/POST /api/config`; `config_store` grava
`data/config.json` (segredos mascarados na leitura) e `engine.rebuild_provider` aplica **sem
reiniciar**. `.env` é só bootstrap. Editáveis: provedor/modelo/`base_url`/chaves, `WHISPER_*`,
voz/`tts_*`, dispositivos de áudio, `meeting_connector` + credenciais `TEAMS_*`.

### Variáveis de ambiente (ver `.env.example`) — *bootstrap opcional*
`ANTHROPIC_API_KEY`/`OPENAI_API_KEY`, `LLM_PROVIDER`/`LLM_MODEL`,
`LLM_BASE_URL`/`OPENAI_BASE_URL`/`ANTHROPIC_BASE_URL`, `LLM_TIMEOUT_S`/`LLM_MAX_RETRIES`,
`WHISPER_*`, `AUDIO_INPUT_DEVICE`/`AUDIO_LOOPBACK_DEVICE`,
`MEETING_CONNECTOR`/`TEAMS_*`, `EPHEMERAL`, `API_KEY`, `RATE_LIMIT_PER_MIN`,
`MAX_COST_USD_PER_MEETING`, `LOG_LEVEL`, `ALLOWED_ORIGINS`, `TTS_*`,
`NOTION_API_KEY`/`NOTION_PARENT_PAGE_ID`, `HOST`/`PORT`.

## 6. Receitas ("como eu faço para…")

### Adicionar uma análise (nova tool da IA)
1. `agent/tools.py`: nova função `async def minha_analise(llm, system, transcript)`,
   no padrão das outras → `return schemas.coerce(Model, await llm.generate_json(system, prompt))`.
2. `agent/schemas.py`: modelo pydantic da saída (campos com defaults).
3. `agent/engine.py`: método `make_minha_analise()` no padrão
   (`async with self._lock: set_state(PROCESSING) → tool → _save(kind) → emit({"type": ...}) → set_state(LISTENING)`).
4. `main.py handle_command`: novo `elif cmd == "request_minha_analise": await engine.make_minha_analise()`.
5. Frontend: `types.ts` (evento + modelo), `store.ts` (case no `applyEvent` + estado),
   um painel em `components/` e botão em `Controls.tsx` (use `run("request_minha_analise")`).
6. Testes: backend (engine emite o evento via FakeLLM) e store (case do evento).

### Adicionar um comando WebSocket
Só passos 4–5 acima. Lembre: o front manda `id` automaticamente (correlação de erro).

### Adicionar um evento backend → painel
`engine`/`main` chamam `emit`/`broadcast` com `{"type": "x", ...}` → adicione em
`types.ts` (`ServerEvent`) e um `case "x"` em `store.applyEvent`.

### Adicionar um painel/aba de UI
Crie em `components/`, use `Card`/`Button`/`Badge` de `ui.tsx`, leia o estado com
`useStore(s => s.x)`. Para nova aba, edite `TABS` e o render em `App.tsx`.

### Adicionar uma setting / campo de persona
`config.py`: campo em `Settings` (env) **ou** em `Behavior`/`Persona` (YAML) com
default. Documente em `.env.example` e/ou `personas/default.yaml`.

### Adicionar um endpoint REST
Em `main.py`, decore com `@app.get/post`. A auth é automática (middleware HTTP
checa `X-API-Key`/`?key=` se `API_KEY` estiver setada). Para body, use pydantic
`BaseModel` (ex.: `KbAdd`, `MeetingStart`).

### Adicionar/trocar provedor de LLM
Implemente `_complete_once` (+ opcional `stream`) numa subclasse de `LLMProvider`
e registre em `llm/__init__.build_provider`. **Não** mexa nos chamadores.

## 7. Convenções e invariantes (cuidado!)

- **Concorrência:** capacidades do engine rodam sob `self._lock` (serializa estado).
  `_rolling_loop` **não** segura o lock — ele chama os `make_*` que travam sozinhos.
  Não chame um método travado de dentro de outro travado (deadlock; lock não é reentrante).
- **Transcrição:** o **backend é a fonte de verdade**. Ao conectar, o WS envia
  `transcript_history` (substitui a lista no store). O `persist` do front **não**
  guarda `transcript` (guarda chat/resumos/etc.).
- **Erros de comando** vão só ao painel de origem (`ws.send_json`), com `id`; já
  resultados normais vão por `broadcast`. Não troque isso sem querer.
- **Handshake do WS** envia 3 mensagens iniciais (`mode`, `state`,
  `transcript_history`) — os testes em `tests/test_commands.py` consomem as 3.
  Se mudar o handshake, ajuste os testes.
- **JSON tolerante:** tools usam `llm.generate_json` (auto-corrige 1x; fallback
  `{"_raw": ...}`). `schemas.coerce` preenche defaults e **preserva `_raw`**.
- **Dependências opcionais** (audio/memory/voice/integrations) são **import tardio**
  com fallback (ver `vad.py`, `whisper_stt.py`, `piper_tts.py`, `_VectorIndex`/`_NullVector`,
  `notion_export.py`). O servidor sobe sem elas.
- **Auth opcional:** ligada só se `API_KEY` definido. REST via middleware HTTP
  (header ou `?key=`); WS via query `?key=`. Não use dependência app-level (vaza p/ WS).
- **Custo/métricas:** `Usage` é acumulado em `LLMProvider`; `estimate_cost`+`PRICING`
  em `llm/base.py`. `engine._check_budget` emite `budget_warning` uma vez.
- **Logging:** use `get_logger("area")`. Não volte a usar `except: pass` silencioso.

## 8. Padrões de teste

- Backend: `tests/test_*.py` (um por leva/área). Provedor real **nunca** é usado:
  `monkeypatch.setattr(engine_mod, "build_provider", lambda p, s: FakeLLM())`.
  `FakeLLM` implementa `complete`/`generate_json` (e `stream` quando preciso).
  Settings de teste: `Settings(_env_file=None)`. API/WS via `fastapi.testclient.TestClient`.
  Dica: ao discriminar prompt no FakeLLM, case por **token com aspas** (ex.: `'"riscos"'`)
  porque `"acoes"` é substring de `informacoes_faltantes`.
- Frontend: `*.test.ts` (store, env node) e `*.test.tsx` (componentes) com pragma
  `// @vitest-environment jsdom` + `afterEach(cleanup)` (Testing Library).

## 9. Diagramas de sequência

### 9.1 Comando de análise (ex.: "Resumir agora")
```mermaid
sequenceDiagram
    participant U as Painel (React)
    participant W as ws.ts
    participant M as main.handle_command
    participant E as MeetingEngine
    participant T as tools + LLMProvider
    participant C as ConnectionManager

    U->>W: send({command:"request_summary", last_minutes:5})
    W->>W: anexa id de correlação
    W->>M: WS frame {command, id}
    M->>E: make_summary(5)
    Note over E: async with _lock
    E->>C: emit {type:"state", state:"processing"}
    E->>T: tools.summarize(llm, system, transcript)
    T->>T: generate_json (timeout+retry+_try_parse) → schemas.coerce
    T-->>E: dict validado
    E->>E: _save("summary", data)
    E->>C: emit {type:"summary", data}
    E->>C: emit {type:"state", state:"listening"}
    C-->>U: broadcast (todos os painéis) → store.applyEvent → painel atualiza
```

### 9.2 Chat com streaming (token a token)
```mermaid
sequenceDiagram
    participant U as Chat.tsx
    participant E as MeetingEngine.chat_stream
    participant P as LLMProvider.stream
    U->>E: command "chat" (texto)
    E->>U: emit state=processing
    loop cada delta
        P-->>E: pedaço de texto
        E->>U: emit {type:"chat_delta", text}
        U->>U: streamingText += delta (cursor ao vivo)
    end
    E->>U: emit {type:"chat_done", text}
    U->>U: empurra mensagem final, limpa streamingText
    E->>U: emit state=listening
```

### 9.3 Captura ao vivo (parcial → final)
```mermaid
sequenceDiagram
    participant A as AudioCapture (threads)
    participant V as VAD
    participant S as WhisperTranscriber
    participant E as MeetingEngine.on_transcription
    participant C as ConnectionManager
    A->>V: bloco de áudio
    V-->>A: é fala?
    A->>S: a cada ~1s (parcial) e no fim do trecho (final)
    S-->>E: texto, is_final
    alt parcial
        E->>C: emit transcript_partial (linha "ao vivo")
    else final
        E->>E: add_segment → memory.add_segment (persiste)
        E->>C: emit transcript
    end
    Note over E: enquanto a IA fala, _capture.mute_mic() (anti-eco)
```

## 10. Glossário dos campos JSON das tools

Cada `make_*` do engine chama uma função de `tools.py` e emite um evento. As que
têm **modelo pydantic** (`agent/schemas.py`) são validadas/coagidas com defaults;
as demais vêm do LLM "como vieram" (ainda passam pelo `_try_parse`). Sempre pode
haver `{"_raw": "..."}` se o modelo falhar em produzir JSON.

| Tool / evento | Validada? | Campos |
|---|---|---|
| `summarize` → `summary` | ✅ `SummaryOut` | `temas: string[]`, `decisoes: string[]`, `duvidas: string[]`, `proximos_passos: string[]`, `resumo: string` |
| `generate_questions` → `questions` | ✅ `QuestionsOut` | `perguntas: {pergunta: string, motivo: string}[]` |
| `identify_risks` → `insights` | ✅ `InsightsOut` | `riscos: {item: string, severidade: "baixa\|media\|alta", ts: number\|null}[]`, `contradicoes: string[]`, `oportunidades: string[]`, `informacoes_faltantes: string[]` |
| `extract_action_items` → `action_items` | ✅ `ActionItemsOut` | `acoes: {acao: string, responsavel: string\|null, prazo: string\|null}[]` |
| `final_summary` → `final_summary` | ❌ raw | `resumo_executivo: string`, `decisoes: string[]`, `proximas_acoes: {acao: string, responsavel: string\|null}[]`, `riscos: string[]`, `oportunidades: string[]`, `perguntas_futuras: string[]`, `pendencias: string[]`, `score: {…}` (anexado de `meeting_score`) |
| `analyze_sentiment` → `sentiment` | ❌ raw | `clima: "positivo\|neutro\|tenso\|negativo"`, `score: number (0..1)`, `resumo: string`, `por_falante: {falante: string, clima: string}[]`, `tensoes: string[]` |
| `meeting_score` → `score` | ❌ raw | `nota_geral: number (0..100)`, `dimensoes: {clareza, decisoes, foco, participacao, proximos_passos: number}`, `justificativa: string`, `melhorias: string[]` |
| `coaching_feedback` → `coaching` | ❌ raw | `apresentacao: {ritmo: string, clareza: string, pontos_fortes: string[], a_melhorar: string[]}`, `participantes: {nome: string, observacao: string}[]` |

Notas:
- `riscos[].ts` é preenchido **no engine** (`_best_segment_ts`), não pelo LLM — é a
  citação (timestamp do trecho de origem), exibida como "↳ hh:mm" no painel.
- Esses campos têm contraparte em `frontend/src/types.ts` (`SummaryData`,
  `InsightsData`, `ActionItem`, `FinalSummaryData`, `SentimentData`, `ScoreData`,
  `CoachingData`). **Ao mudar um campo, atualize os dois lados** + a UI que o lê.
- Quem só usa `raw`: se quiser robustez, crie um modelo em `schemas.py` e aplique
  `coerce` na função de `tools.py` (mesmo padrão das validadas).

## 11. Trabalho deixado para depois (com motivo)

migrações **Alembic** (schema é `CREATE IF NOT EXISTS` + `_migrate()` leve em
`store.py`), **re-ranking** por cross-encoder, **agenda/pacing/templates** de
reunião e o **serviço de mídia .NET (app-hosted)** para áudio ao vivo do bot do
Teams (ver `backend/docs/teams_media.md`). Streaming de TTS por sentença é parcial.

> Já entregues: i18n PT/EN/ES (`i18n.ts`), tema claro/escuro (CSS vars +
> `data-theme`), gráficos recharts, E2E Playwright (`e2e/`) e binário PyInstaller.

## 12. Decisões de arquitetura (e por quê)

- **LLM atrás de `LLMProvider`** (`llm/base.py`): trocar Anthropic↔OpenAI é só
  config; nenhum chamador conhece o SDK. Resiliência/métricas/streaming ficam na
  base, providers só implementam `_complete_once`/`stream`.
- **Lock não-reentrante no engine** (`self._lock`): serializa as transições de
  estado (evita dois `make_*` pisando no `state`). O `_rolling_loop` **não** segura
  o lock — chama os `make_*` que travam individualmente. Assim comandos do usuário
  podem intercalar entre os sub-passos do ciclo e não há deadlock.
- **Backend é fonte de verdade da transcrição**: ao conectar, o WS manda
  `transcript_history` (o store **substitui** a lista). O `persist` do front não
  guarda `transcript`. Evita duplicação/divergência entre localStorage e servidor.
- **Erro direcionado vs. resultado em broadcast**: erros de comando voltam só ao
  painel de origem (com `id`); resultados vão a todos (multi-painel coerente).
- **Deps pesadas = extras com import tardio + fallback** (audio/memory/voice/
  integrations): o servidor sobe em qualquer ambiente (CI/headless) e degrada com
  elegância (ex.: VAD→RMS, vetorial→keyword, TTS→dry-run WAV).
- **JSON tolerante + `schemas.coerce`**: LLMs erram formato; auto-corrige 1x,
  cai em `{"_raw":...}` no pior caso, e a UI nunca recebe campo faltando.
- **Auth via middleware HTTP, não dependency app-level**: dependency de app
  **vaza para o WebSocket** e quebra a injeção (Request vs WebSocket). REST usa
  middleware (header/query); WS valida `?key=` manualmente.
- **Estado do front = Zustand + um único `applyEvent`**: um só ponto traduz
  eventos→estado; trivial de testar (ver `store.test.ts`).
- **Métricas/custo acumulados no `LLMProvider`**: independem de quem chamou; o
  engine só lê via `usage_metrics()`.
- **Efêmero opt-in / persistência default-on**: privacidade sem quebrar o uso atual.

## 13. Exemplos de payload dos eventos

Representativos (campos completos no §10 e em `types.ts`). Todos trafegam como
JSON pelo WebSocket; `error` pode trazer `id` de correlação.

```jsonc
{"type":"mode","mode":"copilot"}
{"type":"state","state":"processing"}            // idle|listening|processing|speaking|waiting
{"type":"transcript","speaker":"Participantes","text":"Vamos lançar em julho.","ts":1718900000.12}
{"type":"transcript_partial","speaker":"Você","text":"acho que dev"}   // linha "ao vivo"
{"type":"transcript_history","segments":[{"speaker":"Você","text":"oi","ts":1718900000.1}]}
{"type":"summary","window_minutes":5,"data":{"temas":["preços"],"decisoes":["adiar lançamento"],"duvidas":[],"proximos_passos":["validar com jurídico"],"resumo":"Discussão sobre..."}}
{"type":"questions","audience":"apresentador","data":{"perguntas":[{"pergunta":"Qual o orçamento?","motivo":"expõe risco"}]}}
{"type":"insights","data":{"riscos":[{"item":"prazo apertado","severidade":"alta","ts":1718900012.0}],"contradicoes":[],"oportunidades":["parceria X"],"informacoes_faltantes":[]}}
{"type":"action_items","data":{"acoes":[{"acao":"enviar proposta","responsavel":"Ana","prazo":"sexta"}]}}
{"type":"sentiment","data":{"clima":"tenso","score":0.35,"resumo":"Há desacordo sobre prazo","por_falante":[{"falante":"Você","clima":"neutro"}],"tensoes":["discussão sobre escopo"]}}
{"type":"score","data":{"nota_geral":72,"dimensoes":{"clareza":70,"decisoes":60,"foco":80,"participacao":75,"proximos_passos":75},"justificativa":"Boa, faltou fechar decisões","melhorias":["definir responsáveis"]}}
{"type":"coaching","data":{"apresentacao":{"ritmo":"adequado","clareza":"boa","pontos_fortes":["objetividade"],"a_melhorar":["resumir no fim"]},"participantes":[{"nome":"João","observacao":"participou pouco"}]}}
{"type":"final_summary","data":{"resumo_executivo":"...","decisoes":["..."],"proximas_acoes":[{"acao":"...","responsavel":"Ana"}],"riscos":["..."],"oportunidades":["..."],"perguntas_futuras":["..."],"pendencias":["..."],"score":{"nota_geral":72}}}
{"type":"intervention","riscos":[{"item":"...","severidade":"alta"}],"contradicoes":["A diz X, B diz não-X"],"data":{/* InsightsOut completo */}}
{"type":"chat","role":"assistant","text":"Resposta completa (sem streaming)."}
{"type":"chat_delta","text":"Olá"}                 // vários, em sequência
{"type":"chat_done","text":"Olá, tudo bem?"}       // fecha o streaming
{"type":"speech_proposal","text":"Acho que devemos validar o prazo.","kind":"comentar"}  // responder|perguntar|comentar
{"type":"speaking","text":"Acho que devemos validar o prazo."}
{"type":"speech_cancelled"}
{"type":"capture","active":true}
{"type":"saved","kind":"question"}                 // -> toast "Pergunta salva!"
{"type":"budget_warning","cost_usd":1.23,"budget_usd":1.00}
{"type":"error","message":"Falha ao executar comando: ...","id":"c5"}
```

Comandos (painel→backend) seguem `{"command":"...","id":"c5",...}`, ex.:
`{"command":"request_summary","last_minutes":5,"id":"c5"}`,
`{"command":"set_mode","mode":"participant"}`,
`{"command":"authorize_speech","text":"texto editado"}`.

---

_Mantém este arquivo atualizado quando mudar arquitetura, comandos, eventos ou
convenções — é o primeiro lugar onde a próxima IA vai olhar._
