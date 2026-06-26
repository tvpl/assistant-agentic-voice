# AI Meeting Agent — assistente agêntica de voz para reuniões

Uma IA conversacional **agêntica** que entra em reuniões (Teams, Slack, Meet, Zoom, podcast),
**escuta em tempo real**, atua como **copiloto privado** (resumos, insights, riscos e perguntas
sugeridas) e — opcionalmente — como **participante por voz**. Personalidade, conhecimento e
nível de participação são configurados por um **template** (`personas/default.yaml`).

Sem depender de plataforma paga: a captura é do **áudio do seu sistema** + microfone, a
transcrição é **local e grátis** (`faster-whisper`), e o raciocínio usa **um único modelo** —
**Anthropic (Claude)**, **OpenAI (GPT)** ou **qualquer endpoint OpenAI-compatible**
(Ollama, LM Studio, vLLM, proxy), agnóstico via configuração.

> ⚙️ **Tudo se configura pela tela "Configurações" do painel** (provedor/URL/chave/modelo,
> dispositivos de áudio, voz, conector de reunião) — aplicado **ao vivo, sem reiniciar**. O
> `.env` é apenas *bootstrap* opcional. E dá para rodar **tudo com um comando** (veja abaixo).

> **Como funciona sem plataforma:** capturamos o que sai pela saída de som do seu computador
> (loopback) + seu microfone. Como isso é só o áudio que já toca no PC, funciona em **qualquer**
> plataforma de reunião, sem bot/integração paga. Por isso, a **captura ao vivo roda na sua
> máquina local** (a que está na reunião). O backend/painel pode rodar local ou num servidor.

> 🤖 **Vai mexer no código (humano ou IA)?** Leia o **[`AGENTE.md`](AGENTE.md)** — mapa do
> repositório, onde cada coisa vive, convenções e receitas para adicionar comandos, eventos,
> ferramentas e painéis sem quebrar nada.

## Arquitetura

```
Áudio do sistema + microfone
   → VAD + faster-whisper (transcrição local)
   → Backend FastAPI  ⇄ WebSocket ⇄  Painel React
   → Motor agêntico (resumir, perguntas, riscos, decisões, memória)
   → LLMProvider (Anthropic | OpenAI)  +  Memória (SQLite / vetorial)
   → (Fase 3) TTS local (Piper) → cabo de áudio virtual → fala na reunião
```

| Camada | Tecnologia |
|---|---|
| Backend | Python 3.11, FastAPI, WebSocket |
| Transcrição | faster-whisper (local, grátis) |
| Modelo de IA | Claude, GPT **ou** OpenAI-compatible (abstração de provedor, URL custom) |
| Memória | SQLite (+ vetorial na Fase 2) |
| Voz (saída) | Piper TTS (Fase 3) |
| Painel | React + TS + Vite + Tailwind (tema claro/escuro, i18n PT/EN/ES, recharts) |

## Estrutura do projeto

```
backend/
  app/
    main.py          # FastAPI: REST + WebSocket, dispatch de comandos, auth/rate-limit
    config.py        # Settings (.env) + persona (YAML)
    modes.py         # enums Mode e AIState
    logging_config.py
    ratelimit.py     # token bucket por conexão
    agent/
      engine.py      # MeetingEngine: estado da reunião + orquestração
      tools.py       # ferramentas de análise (resumo, riscos, action items…)
      prompts.py     # system prompt a partir da persona
      schemas.py     # validação pydantic das saídas das tools
    llm/             # base.py (contrato + resiliência + métricas) + providers
    memory/          # store.py (SQLite + vetorial) + ingest.py (chunking)
    stt/whisper_stt.py
    tts/piper_tts.py
    audio/           # capture.py (loopback+mic) + vad.py
    integrations/    # notion_export.py
  personas/default.yaml
  tests/             # pytest (test_*.py, um por leva/área)
frontend/
  src/
    App.tsx          # shell: abas, banners, layout
    store.ts         # Zustand: estado + applyEvent (reducer dos eventos do WS)
    ws.ts            # cliente WebSocket (reconexão/heartbeat/fila)
    api.ts           # authFetch / withKey
    types.ts         # contratos (ServerEvent etc.)
    components/      # UI (Controls, Panels, Transcript, Chat, Dashboard…)
.github/workflows/ci.yml
docker-compose.yml
```

Detalhe completo (funções-chave, fluxo de dados, receitas de mudança) no **[`AGENTE.md`](AGENTE.md)**.

## Pré-requisitos

- Python 3.11+ e Node 20+
- Uma API key: `ANTHROPIC_API_KEY` **ou** `OPENAI_API_KEY`
- Para captura/transcrição local: dependências de áudio (extra `audio`) e `ffmpeg`
- Para voz na reunião (Fase 3): um **cabo de áudio virtual**
  (Windows: VB-Cable · macOS: BlackHole · Linux: PulseAudio null-sink)

## Como rodar

### Opção A — App local de **um comando** (recomendado)

O backend serve o painel já buildado; um único processo/porta sobe tudo e abre o navegador.

```bash
# Linux/macOS
./scripts/run.sh
# Windows
scripts\run.bat
```

O script builda o painel (`frontend/dist`) se necessário, instala o backend e inicia o
`meeting-agent` (abre o navegador automaticamente; use `--no-browser`/`--port` se quiser).
Equivalente manual: `cd frontend && npm install && npm run build` → `cd ../backend &&
pip install -e ".[dev]" && meeting-agent`. **Toda a configuração** (provedor, chaves, URL,
dispositivos, voz, conector) é feita depois na aba **Configurações** do painel.

### Cliente vs. Backoffice

- O **backend Python é o "cliente"**: ele captura o áudio, transcreve e fala — por isso **roda
  na máquina que está na reunião**. O painel React é a interface de controle.
- O painel tem um seletor de papel no topo: **Cliente** (participa: mostra captura/voz/modo) e
  **Backoffice/Monitor** (só acompanha transcrição/insights/dashboard, podendo apontar para um
  **agente remoto** via "URL do backend" na aba Configurações).

### Tema, idioma e gráficos

No topo do painel: alterne **tema claro/escuro** (sol/lua) e **idioma** (PT/EN/ES) —
ambos persistem no navegador. O **Dashboard** usa gráficos interativos (recharts).

### Empacotar como binário (opcional)

Para distribuir sem exigir Python/Node instalados, gere um binário com PyInstaller
**no SO alvo**:

```bash
./backend/packaging/build.sh        # Linux/macOS  (Windows: backend\packaging\build.bat)
# → backend/dist/meeting-agent/
```

Detalhes e limitações (extras de áudio/voz) em `backend/packaging/meeting_agent.spec`.

### Opção B — Backend + painel separados (dev)

### 1) Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -e ".[dev]"               # núcleo (texto). Extras opcionais abaixo:
#   ".[audio]"  → captura + transcrição local (faster-whisper, soundcard)
#   ".[memory]" → memória de longo prazo vetorial (lancedb + embeddings)
#   ".[voice]"  → fala na reunião (Piper TTS)
cp ../.env.example .env               # edite e coloque sua API key
uvicorn app.main:app --reload --port 8000
```

### 2) Frontend
```bash
cd frontend
npm install
npm run dev        # abre http://localhost:5173 (proxy para o backend em :8000)
```

Abra **http://localhost:5173**. Você pode testar **sem áudio**: digite falas no campo da
transcrição e use os botões *Resumir*, *Sugerir perguntas*, *Riscos*. Para usar áudio real,
clique em **🎙 Iniciar captura** (requer o extra `audio` e estar na máquina da reunião).

### Deploy (Docker)
```bash
cp .env.example backend/.env   # configure a API key
docker compose up --build      # painel em http://localhost:8080
```

## Configurar a IA (persona)

**Provedor, modelo, URL e chave** mudam na aba **Configurações** do painel (aplicado ao vivo).
Escolha entre **Anthropic**, **OpenAI** ou **OpenAI Compatible** (informe a **Base URL**, ex.:
`http://localhost:11434/v1` para Ollama). Use **"Salvar e testar conexão"** para validar.

Personalidade e comportamento (tom, valores, especialidades, intervalo de resumo, gatilhos de
auto-intervenção) ficam em `backend/personas/default.yaml`.

## Modos de operação

- **Silenciosa** — só escuta e transcreve.
- **Copiloto** — envia insights/resumos/perguntas **apenas para você** (a IA não fala).
- **Participante** — pode **falar na reunião** mediante autorização.
- **Auto-intervenção** — emite **alertas proativos** ao detectar riscos graves/contradições
  (texto). Pode também *propor* uma fala automaticamente, mas **falar exige sua autorização**.

## Memória de longo prazo (Fase 2)

A IA persiste resumos, insights, decisões e atas em `backend/data/memory.db` (SQLite) e
recupera contexto relevante para enriquecer respostas. Com o extra `memory` instalado, a busca
é **semântica** (lancedb + embeddings locais); sem ele, há **fallback por palavra-chave**.
Para dar conhecimento próprio à IA, liste arquivos (PDF/MD/TXT) em `knowledge_base.paths` no
`personas/default.yaml` — eles são ingeridos na inicialização.

## Conector de reunião (Teams e outras plataformas)

Na aba **Configurações → Reunião**, escolha como a IA entra e ouve:

- **Loopback + cabo virtual** (recomendado): captura o áudio do sistema + microfone e fala por
  um cabo virtual. Funciona no **Teams** e em qualquer plataforma, sem custo. Selecione os
  dispositivos de entrada/saída nos dropdowns; o backend roda na máquina da reunião.
- **Bot oficial do Teams (Azure)**: entra/sai da call via Microsoft Graph com credenciais do
  Azure (tenant/client id/secret). Entra de fato no plano de controle; a **transcrição ao vivo
  do áudio dos participantes** exige *app-hosted media* (infra de mídia .NET) — sem ela o
  conector degrada com aviso. O serviço de mídia injeta transcrições em
  `POST /api/transcript/ingest` (mesmo pipeline da captura local). Arquitetura e passo a passo
  em [`backend/docs/teams_media.md`](backend/docs/teams_media.md). Para áudio ao vivo sem infra
  extra, use o **Loopback**.

## Voz na reunião (Fase 3) — só com autorização

1. Instale o extra: `pip install -e ".[voice]"` e baixe uma voz Piper (.onnx) para
   `backend/models/piper/` (ex.: `pt_BR-faber-medium` em
   [piper-voices](https://huggingface.co/rhasspy/piper-voices)); aponte o caminho na aba
   **Configurações → Voz**.
2. Instale um **cabo de áudio virtual** e selecione-o como **microfone** na reunião:
   Windows → VB-Cable · macOS → BlackHole · Linux → `pactl load-module module-null-sink`.
   Selecione esse cabo como **dispositivo de saída** em Configurações → Voz e use **"Salvar e
   testar áudio"** para confirmar.
3. No painel (modo *Participante*/*Auto*): clique em **Propor resposta/pergunta/comentário** →
   a IA redige a fala → você **revisa/edita** → **Autorizar e falar**. Sem modelo/dispositivo,
   a fala é gravada como WAV em `backend/data/` (dry-run), útil para testar.

## Análise e dashboard executivo (Fase 4)

Na **Reunião ao vivo**, além de resumos e perguntas, a IA produz **sentimento/clima**, **score de
qualidade** (clareza, decisões, foco, participação, próximos passos) e **coaching** de
apresentação — sob demanda nos botões e automaticamente no resumo rotativo. A aba **Dashboard
executivo** agrega o histórico entre reuniões (da memória): média de scores, tendência de
sentimento, decisões, temas recorrentes e lista de reuniões — via `GET /api/dashboard`.

## Robustez e observabilidade

O sistema foi endurecido para uso real:

- **Chamadas de LLM resilientes:** timeout por chamada e *retry* com backoff
  exponencial (`LLM_TIMEOUT_S`, `LLM_MAX_RETRIES`); JSON inválido é
  auto-corrigido com uma tentativa extra antes de qualquer fallback.
- **Observabilidade:** logging estruturado (`LOG_LEVEL`) e métricas de uso do
  LLM (tokens/latência) em `GET /api/metrics` e em `GET /api/health`.
- **Tempo real confiável:** o painel reconecta com backoff exponencial +
  *heartbeat* e enfileira comandos enquanto estiver offline; erros de comando
  voltam apenas para o painel de origem (com correlação de `id`).
- **Exportar ata:** `GET /api/meeting/{id}/export` gera a ata/transcrição em
  Markdown — disponível no botão **Exportar ata** do painel.
- **Publicar no Notion (opcional):** `POST /api/meeting/{id}/export/notion`
  cria a ata como página no Notion (botão **Enviar ao Notion**). Requer o extra
  `integrations` e `NOTION_API_KEY`/`NOTION_PARENT_PAGE_ID`.
- **Transcrição persistente:** os trechos são salvos no SQLite; ao reiniciar, a
  reunião recente é **retomada** e novos painéis/reconexões recebem o histórico.
- **Busca híbrida na memória:** combina recuperação semântica + por palavra-chave.
- **Auto-intervenção configurável:** `intervention_triggers` na persona controlam
  de fato quando a IA alerta (riscos, contradições, oportunidades, etc.).
- **CORS configurável** via `ALLOWED_ORIGINS` (libere só o painel em produção).
- **Janelas de contexto** (chat e sentimento) configuráveis na persona
  (`chat_context_minutes`, `sentiment_window_minutes`).
- **CI:** GitHub Actions roda `ruff`, `pytest`, `eslint`, `vitest` e o build.

## Captura, IA agêntica e conhecimento

- **Captura melhor:** VAD (`webrtcvad`, com fallback de energia), **transcrição
  incremental** (texto ao vivo) e **gate de eco** (mic silenciado enquanto a IA
  fala). `WHISPER_BEAM_SIZE`/`WHISPER_LANGUAGE` configuráveis.
- **Privacidade:** modo **efêmero** (`EPHEMERAL`, nada em disco), **auth** opcional
  por API key, rate limiting e **alerta de custo** por reunião.
- **IA que fecha o ciclo:** saídas validadas por schema, **action items** em tempo
  real (com dedup) e **citações** ligando riscos ao trecho de origem.
- **Agêntico + streaming:** chat com resposta **token a token** e botão
  **"Analisar (agente)"** em que o modelo decide quais análises rodar.
- **Base de conhecimento:** aba **Conhecimento** para adicionar/remover documentos
  (`/api/kb`), busca **híbrida** e chunking consciente de sentenças.
- **UX:** transcrição **virtualizada** com busca, **ata in-app** (modal), tema
  escuro com foco/contraste acessíveis e persistência de sessão.

> **Já entregues nesta fase:** i18n PT/EN/ES, tema claro/escuro, gráficos do dashboard
> (recharts), E2E (Playwright), empacotamento em binário (PyInstaller) e conector de Teams
> (loopback + bot Azure).
>
> **Itens deixados para uma leva futura:** migrações Alembic, re-ranking por cross-encoder,
> agenda/pacing/templates de reunião e o serviço de *app-hosted media* .NET para áudio ao
> vivo do bot do Teams (ver `backend/docs/teams_media.md`).

## Roadmap

- **Fase 1:** captura → transcrição → painel, resumos rotativos, perguntas, riscos,
  chat privado com a IA, persona configurável, provedor Anthropic/OpenAI. ✅
- **Fase 2:** memória de longo prazo (SQLite + vetorial), ingestão de PDFs/notas, resumo
  final/ata, auto-intervenção em texto. ✅
- **Fase 3:** voz (Piper TTS) + cabo de áudio virtual, fluxo "propor → autorizar → falar". ✅
- **Fase 4:** análise de sentimento, score de qualidade, coaching/participação e **dashboard
  executivo** (histórico entre reuniões: decisões, temas recorrentes, tendências). ✅

## Testes e qualidade

```bash
# Backend
cd backend && source .venv/bin/activate
ruff check .                                            # lint
pytest                                                  # testes

# Frontend
cd frontend
npm run lint                                            # eslint
npm test                                                # vitest (store + componentes)
npm run build                                           # checagem de tipos (tsc) + build
```

O mesmo conjunto roda no CI (`.github/workflows/ci.yml`) a cada push/PR.
