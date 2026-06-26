# Bot oficial do Teams — áudio ao vivo (app-hosted media)

Este documento descreve, com honestidade, **o que já existe** no conector `teams_bot`
e **o que falta** para transcrever o áudio ao vivo dos participantes como um bot oficial
do Microsoft Teams.

## O que já está implementado (plano de controle)

`backend/app/meeting/teams_bot.py` (`TeamsBotConnector`):

- Autenticação **client-credentials** no Microsoft Graph (tenant/client id/secret).
- **Entrar/sair** da call: `POST/DELETE /communications/calls`.
- `status()` e *degradação graciosa* (sem credenciais/infra → entra/sai e reporta, sem
  derrubar o servidor), selecionável pela tela de Configurações.

Ponto de integração de transcrição já exposto pelo backend:

- `POST /api/transcript/ingest` `{ speaker, text, is_final }` → injeta no **mesmo pipeline**
  da captura local (`engine.on_transcription`), gerando os eventos `transcript`/
  `transcript_partial` e alimentando resumos, riscos, sentimento etc.

## O que falta (a parte difícil: a mídia)

O Teams **não** entrega o áudio dos participantes pelo Graph REST. É preciso um
**serviço de mídia em tempo real** ("app-hosted media"), hoje suportado oficialmente
pelo **Microsoft Graph Communications Calling SDK em .NET (Windows)**. Esse serviço:

1. Recebe os fluxos RTP de áudio da call (mixed ou por participante).
2. Transcreve (Whisper/Azure Speech/etc.).
3. **Posta** cada trecho em `POST /api/transcript/ingest` deste backend.
4. Para a IA **falar**: recebe o WAV/PCM sintetizado (Piper, via TTS local) e o injeta
   no fluxo de saída da call (audio routing do SDK de mídia).

```
Teams call ──RTP──▶ [Serviço de mídia .NET (app-hosted)] ──STT──▶ POST /api/transcript/ingest
                                  ▲                                         │
                                  └──────── áudio TTS (PCM) ◀── backend (Piper) 
```

### Por que não é Python puro
O runtime de mídia em tempo real (Real-time Media Platform) é distribuído como SDK
**.NET** e requer hospedagem específica (VM Windows/contêiner com endpoints de mídia
públicos, certificados TLS e portas de mídia). Não há binding Python oficial e estável.
Por isso entregamos o **plano de controle** em Python e o **contrato de integração**
(`/api/transcript/ingest`), deixando o serviço de mídia como um componente externo.

## Passo a passo para habilitar (resumo)

1. **Azure AD**: registre um app, conceda permissões de aplicativo
   `Calls.AccessMedia.All`, `Calls.JoinGroupCall.All` (admin consent). Gere client secret.
2. Preencha tenant/client id/secret e o **callback endpoint** na tela de Configurações.
3. Suba um **serviço de mídia .NET** (baseado nos *Graph Communications samples*) que:
   - registre o callback de chamada,
   - transcreva o áudio e poste em `/api/transcript/ingest` deste backend,
   - reproduza o áudio TTS recebido do backend na call.
4. Selecione o conector **"Bot oficial do Teams (Azure)"** e use **Entrar na reunião**.

## Alternativa robusta sem infra extra
O conector **Loopback** captura o áudio do sistema + microfone e fala por um cabo de
áudio virtual — funciona no Teams (e em qualquer plataforma) **sem** Azure nem serviço
de mídia. É o caminho recomendado para áudio ao vivo imediato.
