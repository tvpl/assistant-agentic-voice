# Changelog

Todas as mudanças relevantes deste projeto. Formato inspirado em
[Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [Não lançado] — config em runtime, OpenAI-compatible, voz/Teams, UI e app local

Branch `claude/system-issues-architecture-ctmcm2`. Backend: 91 testes + `ruff`.
Frontend: 20 testes + `eslint` + build + E2E (Playwright). Tudo via CI.

### Adicionado
- **Configuração em runtime** (`config_store.py`): JSON sobreposto ao `.env`, aplicado
  **sem reiniciar**; `GET/POST /api/config` (segredos mascarados) e `POST /api/config/test-llm`.
  Tela **Configurações** no painel.
- **OpenAI Compatible**: provedor com `base_url` custom (Ollama/LM Studio/vLLM/proxy);
  `base_url` também para Anthropic/OpenAI.
- **Conector de reunião plugável** (`app/meeting/`): `LoopbackConnector` (áudio do sistema +
  cabo virtual) e `TeamsBotConnector` (Graph join/leave, degrada sem infra). Comandos
  `join_meeting`/`leave_meeting`; evento `connector_status`.
- **Áudio**: `GET /api/audio/devices`, seleção de mic/loopback, `POST /api/audio/test-output`.
- **App local de um comando**: backend serve `frontend/dist`; CLI `meeting-agent`;
  `scripts/run.sh|bat`. Empacotamento **PyInstaller** (`backend/packaging/`).
- **Frontend**: papéis **client/backoffice** + URL de backend configurável; **tema claro/escuro**;
  **i18n PT/EN/ES**; **Markdown** (chat/ata/resumos); **gráficos recharts** no dashboard;
  primitivos de UI (`Input/Select/Textarea/Toggle/Modal`); code-split das telas pesadas.
- **Teams app-hosted media**: hook `POST /api/transcript/ingest` + `backend/docs/teams_media.md`.
- **E2E Playwright** (`e2e/`) + job de CI.

## [Não lançado] — evolução de sistema, mecânica e UI (Levas 0–6)

Branch `claude/system-mechanics-ui-review-urb1yx`. Eleva o projeto de PoC a um
nível mais completo e profissional, em levas amplas e testadas. Backend: 69
testes + `ruff`. Frontend: 17 testes + `eslint` + build. Tudo via CI.

### Leva 0 — Robustez, observabilidade e polimento de UI
- **Adicionado**: timeout + retry com backoff nas chamadas de LLM
  (`LLM_TIMEOUT_S`, `LLM_MAX_RETRIES`); auto-correção de JSON inválido.
- **Adicionado**: logging estruturado (`LOG_LEVEL`); métricas de uso do LLM em
  `GET /api/metrics` e `GET /api/health`.
- **Adicionado**: design system (`Card`/`Button`/`Badge`/`Spinner`), ícones
  `lucide-react`, estados de loading/erro, toasts, acessibilidade (tabs ARIA,
  `aria-live`, foco visível) e responsividade (breakpoint de tablet).
- **Adicionado**: WebSocket resiliente (backoff exponencial, heartbeat, fila de
  envio, status de reconexão); export de ata em Markdown.
- **Mudado**: erros de comando passam a voltar só ao painel de origem (com `id`).
- **Mudado**: CORS configurável (`ALLOWED_ORIGINS`); janelas de contexto
  configuráveis na persona.
- **Corrigido**: substituídos `except: pass` silenciosos por logging.

### Leva 1 — IA mais rica, persistência e integração
- **Adicionado**: busca **híbrida** na memória (semântica + keyword com dedup).
- **Adicionado**: persistência da transcrição (SQLite) com **retomada** da
  reunião recente ao reiniciar; novos painéis recebem `transcript_history`.
- **Adicionado**: exportar ata para o **Notion** (`POST /api/meeting/{id}/export/notion`).
- **Adicionado**: persistência de sessão no painel (localStorage) e drill-down no
  dashboard; **CI** (GitHub Actions).
- **Mudado**: `intervention_triggers` da persona passam a controlar de fato a
  auto-intervenção.

### Leva 2 — Núcleo de áudio
- **Adicionado**: VAD (`webrtcvad`, fallback de energia); **transcrição
  incremental** (evento `transcript_partial`); **gate de eco** (mic mudo enquanto
  a IA fala); `WHISPER_BEAM_SIZE`/`WHISPER_LANGUAGE`.

### Leva 3 — Privacidade e segurança
- **Adicionado**: modo **efêmero** (`EPHEMERAL`); **auth** opcional por API key
  (REST + WS); **rate limiting** por conexão; alerta de **custo** por reunião
  (`MAX_COST_USD_PER_MEETING`) com tabela de preços; banner de consentimento.

### Leva 4 — IA que fecha o ciclo
- **Adicionado**: validação de schema (pydantic) das saídas das tools; **action
  items** em tempo real com dedup; **citações** ligando riscos ao trecho de
  origem (timestamp); few-shot nos prompts.

### Leva 5 — Agêntico e streaming
- **Adicionado**: streaming de chat token a token (`chat_delta`/`chat_done`);
  **loop de tool-calling** (`agent_turn`) com botão "Analisar (agente)".

### Leva 6 — Conhecimento, produção/DX e UX
- **Adicionado**: CRUD da base de conhecimento (`/api/kb`) + aba **Conhecimento**;
  chunking consciente de sentenças + dedup na ingestão; migração leve de schema.
- **Adicionado**: ciclo de vida da reunião (`/api/meeting/start`|`end`); uso do
  modelo (custo/tokens/latência) no dashboard.
- **Adicionado**: transcrição **virtualizada** com busca; **ata in-app** (modal);
  confirmação ao ativar modo Auto; testes de componente (Testing Library).
- **Adicionado**: `ruff` (backend) e `eslint` (frontend) no CI; healthcheck no
  `docker-compose`.

### Documentação
- **Adicionado**: `AGENTE.md` (mapa do repo, fluxo de dados, diagramas de
  sequência, referências de comandos/eventos/REST, receitas, decisões de
  arquitetura, glossário de campos JSON e exemplos de payload).
- **Mudado**: `README.md` com estrutura do projeto, ponteiro para `AGENTE.md` e
  seção de testes/qualidade (ruff/eslint).

### Deixado para depois (com motivo, ver `README`/`AGENTE.md`)
i18n PT/EN/ES; tema claro (refator de tokens de cor); migrações Alembic;
re-ranking por cross-encoder; agenda/pacing/templates de reunião; E2E (Playwright).

## [0.1.0] — base (Fases 1–4)
- Captura → transcrição local → painel; resumos rotativos, perguntas, riscos,
  chat privado; persona configurável; provedor Anthropic/OpenAI.
- Memória de longo prazo (SQLite + vetorial), ingestão de PDFs/notas, ata final,
  auto-intervenção em texto.
- Voz (Piper TTS) + fluxo "propor → autorizar → falar".
- Sentimento, score de qualidade, coaching e dashboard executivo.
