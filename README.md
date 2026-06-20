# AI Meeting Agent — assistente agêntica de voz para reuniões

Uma IA conversacional **agêntica** que entra em reuniões (Teams, Slack, Meet, Zoom, podcast),
**escuta em tempo real**, atua como **copiloto privado** (resumos, insights, riscos e perguntas
sugeridas) e — opcionalmente — como **participante por voz**. Personalidade, conhecimento e
nível de participação são configurados por um **template** (`personas/default.yaml`).

Sem depender de plataforma paga: a captura é do **áudio do seu sistema** + microfone, a
transcrição é **local e grátis** (`faster-whisper`), e o raciocínio usa **um único modelo** —
**Anthropic (Claude)** ou **OpenAI (GPT)**, agnóstico via configuração.

> **Como funciona sem plataforma:** capturamos o que sai pela saída de som do seu computador
> (loopback) + seu microfone. Como isso é só o áudio que já toca no PC, funciona em **qualquer**
> plataforma de reunião, sem bot/integração paga. Por isso, a **captura ao vivo roda na sua
> máquina local** (a que está na reunião). O backend/painel pode rodar local ou num servidor.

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
| Modelo de IA | Claude **ou** GPT (abstração de provedor) |
| Memória | SQLite (+ vetorial na Fase 2) |
| Voz (saída) | Piper TTS (Fase 3) |
| Painel | React + TypeScript + Vite + Tailwind |

## Pré-requisitos

- Python 3.11+ e Node 20+
- Uma API key: `ANTHROPIC_API_KEY` **ou** `OPENAI_API_KEY`
- Para captura/transcrição local: dependências de áudio (extra `audio`) e `ffmpeg`
- Para voz na reunião (Fase 3): um **cabo de áudio virtual**
  (Windows: VB-Cable · macOS: BlackHole · Linux: PulseAudio null-sink)

## Como rodar (local)

### 1) Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -e ".[audio,dev]"        # sem captura: pip install -e ".[dev]"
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

Edite `backend/personas/default.yaml` para definir **nome, tom, valores, especialidades,
opiniões, limites**, intervalo de resumo, gatilhos de auto-intervenção e o **provedor/modelo**.
Para usar OpenAI em vez de Claude, basta `model.provider: openai` e `model.name: gpt-4o`
(ou definir `LLM_PROVIDER`/`LLM_MODEL` no `.env`).

## Modos de operação

- **Silenciosa** — só escuta e transcreve.
- **Copiloto** — envia insights/resumos/perguntas **apenas para você** (a IA não fala).
- **Participante** — pode **falar na reunião** mediante autorização (Fase 3).
- **Auto-intervenção** — pode intervir ao detectar riscos/contradições/oportunidades.

## Roadmap

- **Fase 1 (este MVP):** captura → transcrição → painel, resumos rotativos, perguntas, riscos,
  chat privado com a IA, persona configurável, provedor Anthropic/OpenAI. ✅
- **Fase 2:** memória de longo prazo (SQLite + vetorial), ingestão de PDFs/notas, decisões,
  resumo final/ata, auto-intervenção em texto.
- **Fase 3:** voz (Piper TTS) + cabo de áudio virtual, fluxo de "autorizar fala".
- **Fase 4:** análise de sentimento, score da reunião, dashboard executivo.

## Testes

```bash
cd backend && source .venv/bin/activate && pytest
cd frontend && npm run build      # checagem de tipos + build
```
