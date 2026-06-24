import i18n from "i18next";
import { initReactI18next } from "react-i18next";

/**
 * Internacionalização (PT/EN/ES). O catálogo cobre as superfícies principais do
 * painel (navegação, status, controles, painéis, dashboard e configurações).
 * Idioma persistido em localStorage ("lang"); seletor no StatusBar.
 */
const pt = {
  common: { save: "Salvar", cancel: "Cancelar", retry: "Tentar de novo", loading: "Carregando…", apply: "Aplicar" },
  tabs: { live: "Reunião ao vivo", dashboard: "Dashboard executivo", kb: "Conhecimento", settings: "Configurações" },
  app: {
    subtitle: "assistente agêntica de reuniões",
    serverError: "Não foi possível conectar ao servidor.",
    backoffice:
      "Modo Backoffice — monitorando um agente. Controles de captura/voz ficam na máquina que participa da reunião (papel “Cliente”).",
  },
  status: {
    remote: "remoto",
    inMeeting: "● na reunião",
    connector: "conector",
    role: { client: "Cliente", backoffice: "Backoffice" },
    state: { idle: "Em espera", listening: "Escutando", processing: "Processando", speaking: "Falando", waiting: "Aguardando" },
    conn: { connecting: "conectando…", connected: "conectado", reconnecting: "reconectando…", offline: "offline" },
    themeLight: "Tema claro",
    themeDark: "Tema escuro",
  },
  mode: {
    silent: "Silenciosa", copilot: "Copiloto", participant: "Participante", auto: "Auto-intervenção",
    silentHint: "Só escuta e transcreve", copilotHint: "Insights só para você",
    participantHint: "Pode falar (com autorização)", autoHint: "Pode intervir sozinha",
    confirmTitle: "Ativar Auto-intervenção?",
    confirmBody:
      "No modo Auto-intervenção a IA pode emitir alertas proativos e propor falas automaticamente ao detectar riscos ou contradições. A fala na reunião continua exigindo sua autorização. Deseja continuar?",
    confirmOk: "Ativar",
  },
  controls: {
    start: "Iniciar captura", stop: "Parar captura", agent: "Analisar (agente)", agentTitle: "A IA decide quais análises rodar",
    summary: "Resumir agora", questions: "Sugerir perguntas", risks: "Riscos & oportunidades",
    sentiment: "Sentimento", score: "Score", coaching: "Coaching", actionItems: "Action items",
    finalSummary: "Resumo final / ata", exportAta: "Exportar ata", viewAta: "Ver ata", notion: "Enviar ao Notion",
    notionTitle: "Publicar a ata como página no Notion (requer configuração)",
  },
  consent: {
    text: "Esta sessão captura e transcreve áudio da reunião. Garanta o consentimento dos participantes antes de iniciar a captura.",
    keyPlaceholder: "API key (se exigida)", agree: "Entendi e concordo",
  },
  chat: { title: "Conversar com a IA (privado)", empty: "Pergunte algo sobre a reunião ou peça uma opinião.", typing: "digitando…", placeholder: "Mensagem para a IA…", send: "Enviar" },
  voice: {
    title: "Participação por voz (com autorização)",
    enableHint: "Ative o modo Participante para a IA falar na reunião.",
    proposeAnswer: "Propor resposta", proposeQuestion: "Propor pergunta", proposeComment: "Propor comentário",
    speaking: "Falando na reunião…",
    reviewHint: "Proposta da IA ({{kind}}) — revise antes de autorizar (Ctrl+Enter para autorizar):",
    authorize: "Autorizar e falar", discard: "Descartar",
    idle: "Peça uma fala acima. A IA propõe o texto; você revisa e autoriza.",
  },
  transcript: {
    title: "Conversa em tempo real", search: "Buscar…",
    emptyNone: "Sem fala ainda. Inicie a captura ou digite abaixo para simular.",
    emptySearch: "Nenhum resultado para a busca.", simulate: "Digite uma fala para simular…", send: "Enviar",
  },
  panels: {
    summaryRecent: "Resumo recente", summaryWin: "Resumo (últimos {{min}} min)", noSummary: "Nenhum resumo ainda.",
    themes: "Sem temas.", decisions: "Decisões", nextSteps: "Próximos passos",
    insights: "Insights · Riscos · Oportunidades", noAnalysis: "Sem análise ainda.",
    risks: "Riscos", noRisks: "Nenhum risco.", opportunities: "Oportunidades", contradictions: "Contradições",
    missingInfo: "Informações faltantes", none: "Nenhuma.",
    finalTitle: "Resumo final · Ata", pending: "Pendências", futureQuestions: "Perguntas futuras",
    interventions: "Auto-intervenções",
    actionItems: "Action items", noActions: "Nenhuma ação detectada ainda.",
    questions: "Perguntas sugeridas", askQuestions: "Clique em “Sugerir perguntas”.", saveNote: "salvar",
    climate: "Clima · Sentimento", positive: "{{pct}}% positivo",
    scoreTitle: "Score da reunião", howToImprove: "Como melhorar",
    coachingTitle: "Coaching · Participação", rhythm: "Ritmo", clarity: "Clareza",
    strengths: "Pontos fortes", toImprove: "A melhorar", participants: "Participantes",
  },
  dashboard: {
    title: "Dashboard executivo", refresh: "Atualizar", loadError: "Não foi possível carregar o dashboard.",
    avgScore: "Média de score", sentimentTrend: "Tendência de sentimento", noRecords: "Sem registros.",
    meetings: "Reuniões", inMemory: "registradas na memória",
    modelUsage: "Uso do modelo (reunião atual)", cost: "custo estimado", tokens: "tokens", calls: "chamadas", latency: "latência média",
    recurringThemes: "Temas recorrentes", noThemes: "Nenhum tema ainda.",
    recentDecisions: "Decisões recentes", noDecisions: "Nenhuma decisão registrada.",
    history: "Histórico de reuniões", viewAta: "ver ata",
  },
  settings: {
    llm: "Modelo de IA (LLM)", provider: "Provedor", model: "Modelo", baseUrl: "Base URL",
    baseUrlHintCompat: "Obrigatório p/ OpenAI Compatible (ex.: http://localhost:11434/v1)",
    baseUrlHint: "Opcional: proxy / endpoint self-hosted", apiKey: "API key",
    keyConfigured: "configurada ({{hint}})", keyNot: "não configurada", keyNotLocal: "não configurada (servidores locais podem não exigir)",
    keepBlank: "•••• (deixe em branco para manter)", temperature: "Temperatura", maxTokens: "Máx. tokens",
    testConn: "Salvar e testar conexão",
    transcription: "Transcrição (Whisper)", procDevice: "Dispositivo de processamento", language: "Idioma", langAuto: "vazio = detecção automática",
    meeting: "Reunião — como a IA entra e ouve", connector: "Conector",
    connectorTeamsHint: "Bot oficial do Teams via Azure (entra/sai; mídia ao vivo exige app-hosted media)",
    connectorLoopHint: "Áudio do sistema + cabo virtual — funciona em qualquer plataforma",
    connectorLoop: "Loopback + cabo virtual (recomendado)", connectorTeams: "Bot oficial do Teams (Azure)",
    mic: "Microfone (você)", micHint: "vazio = padrão do sistema", sysOut: "Saída capturada (participantes)", sysOutHint: "loopback do alto-falante",
    default: "Padrão", join: "Entrar na reunião", leave: "Sair da reunião",
    voice: "Voz (fala na reunião)", ttsEnabled: "TTS habilitado", outDevice: "Dispositivo de saída", outDeviceHint: "aponte para o cabo de áudio virtual",
    piperModel: "Modelo Piper (.onnx)", testAudio: "Salvar e testar áudio",
    connection: "Conexão do painel", backendUrl: "URL do backend", backendUrlHint: "vazio = mesma origem; preencha p/ monitorar um agente remoto",
    panelKey: "API key do painel", panelKeyHint: "se o backend exigir autenticação", applyConn: "Aplicar conexão",
    liveBadge: "Aplicado ao vivo, sem reiniciar", saveCfg: "Salvar configuração",
    loadFail: "Não foi possível carregar a configuração.", saveOk: "Configuração salva!", saveFail: "Falha ao salvar a configuração.",
    connUpdated: "Conexão atualizada — reconectando…", toneSent: "Tom enviado ao dispositivo de saída.",
    audioFail: "Saída de áudio indisponível: {{err}}.", testErr: "Erro ao testar a conexão.",
  },
};

const en: typeof pt = {
  common: { save: "Save", cancel: "Cancel", retry: "Try again", loading: "Loading…", apply: "Apply" },
  tabs: { live: "Live meeting", dashboard: "Executive dashboard", kb: "Knowledge", settings: "Settings" },
  app: {
    subtitle: "agentic meeting assistant",
    serverError: "Could not connect to the server.",
    backoffice:
      "Backoffice mode — monitoring an agent. Capture/voice controls live on the machine that joins the meeting (the “Client” role).",
  },
  status: {
    remote: "remote", inMeeting: "● in meeting", connector: "connector",
    role: { client: "Client", backoffice: "Backoffice" },
    state: { idle: "Idle", listening: "Listening", processing: "Processing", speaking: "Speaking", waiting: "Waiting" },
    conn: { connecting: "connecting…", connected: "connected", reconnecting: "reconnecting…", offline: "offline" },
    themeLight: "Light theme", themeDark: "Dark theme",
  },
  mode: {
    silent: "Silent", copilot: "Copilot", participant: "Participant", auto: "Auto-intervention",
    silentHint: "Only listens and transcribes", copilotHint: "Insights only for you",
    participantHint: "Can speak (with authorization)", autoHint: "Can intervene on its own",
    confirmTitle: "Enable Auto-intervention?",
    confirmBody:
      "In Auto-intervention mode the AI may raise proactive alerts and propose remarks automatically when it detects risks or contradictions. Speaking in the meeting still requires your authorization. Continue?",
    confirmOk: "Enable",
  },
  controls: {
    start: "Start capture", stop: "Stop capture", agent: "Analyze (agent)", agentTitle: "The AI decides which analyses to run",
    summary: "Summarize now", questions: "Suggest questions", risks: "Risks & opportunities",
    sentiment: "Sentiment", score: "Score", coaching: "Coaching", actionItems: "Action items",
    finalSummary: "Final summary / minutes", exportAta: "Export minutes", viewAta: "View minutes", notion: "Send to Notion",
    notionTitle: "Publish the minutes as a Notion page (requires setup)",
  },
  consent: {
    text: "This session captures and transcribes the meeting audio. Ensure participants consent before starting capture.",
    keyPlaceholder: "API key (if required)", agree: "I understand and agree",
  },
  chat: { title: "Chat with the AI (private)", empty: "Ask something about the meeting or request an opinion.", typing: "typing…", placeholder: "Message to the AI…", send: "Send" },
  voice: {
    title: "Voice participation (with authorization)",
    enableHint: "Enable Participant mode for the AI to speak in the meeting.",
    proposeAnswer: "Propose answer", proposeQuestion: "Propose question", proposeComment: "Propose comment",
    speaking: "Speaking in the meeting…",
    reviewHint: "AI proposal ({{kind}}) — review before authorizing (Ctrl+Enter to authorize):",
    authorize: "Authorize and speak", discard: "Discard",
    idle: "Request a remark above. The AI drafts the text; you review and authorize.",
  },
  transcript: {
    title: "Real-time conversation", search: "Search…",
    emptyNone: "No speech yet. Start capture or type below to simulate.",
    emptySearch: "No results for the search.", simulate: "Type a line to simulate…", send: "Send",
  },
  panels: {
    summaryRecent: "Recent summary", summaryWin: "Summary (last {{min}} min)", noSummary: "No summary yet.",
    themes: "No topics.", decisions: "Decisions", nextSteps: "Next steps",
    insights: "Insights · Risks · Opportunities", noAnalysis: "No analysis yet.",
    risks: "Risks", noRisks: "No risks.", opportunities: "Opportunities", contradictions: "Contradictions",
    missingInfo: "Missing information", none: "None.",
    finalTitle: "Final summary · Minutes", pending: "Pending", futureQuestions: "Future questions",
    interventions: "Auto-interventions",
    actionItems: "Action items", noActions: "No actions detected yet.",
    questions: "Suggested questions", askQuestions: "Click “Suggest questions”.", saveNote: "save",
    climate: "Climate · Sentiment", positive: "{{pct}}% positive",
    scoreTitle: "Meeting score", howToImprove: "How to improve",
    coachingTitle: "Coaching · Participation", rhythm: "Pace", clarity: "Clarity",
    strengths: "Strengths", toImprove: "To improve", participants: "Participants",
  },
  dashboard: {
    title: "Executive dashboard", refresh: "Refresh", loadError: "Could not load the dashboard.",
    avgScore: "Average score", sentimentTrend: "Sentiment trend", noRecords: "No records.",
    meetings: "Meetings", inMemory: "stored in memory",
    modelUsage: "Model usage (current meeting)", cost: "estimated cost", tokens: "tokens", calls: "calls", latency: "avg latency",
    recurringThemes: "Recurring themes", noThemes: "No topics yet.",
    recentDecisions: "Recent decisions", noDecisions: "No decisions recorded.",
    history: "Meeting history", viewAta: "view minutes",
  },
  settings: {
    llm: "AI model (LLM)", provider: "Provider", model: "Model", baseUrl: "Base URL",
    baseUrlHintCompat: "Required for OpenAI Compatible (e.g. http://localhost:11434/v1)",
    baseUrlHint: "Optional: proxy / self-hosted endpoint", apiKey: "API key",
    keyConfigured: "configured ({{hint}})", keyNot: "not configured", keyNotLocal: "not configured (local servers may not require it)",
    keepBlank: "•••• (leave blank to keep)", temperature: "Temperature", maxTokens: "Max tokens",
    testConn: "Save and test connection",
    transcription: "Transcription (Whisper)", procDevice: "Processing device", language: "Language", langAuto: "empty = auto-detect",
    meeting: "Meeting — how the AI joins and listens", connector: "Connector",
    connectorTeamsHint: "Official Teams bot via Azure (joins/leaves; live media needs app-hosted media)",
    connectorLoopHint: "System audio + virtual cable — works on any platform",
    connectorLoop: "Loopback + virtual cable (recommended)", connectorTeams: "Official Teams bot (Azure)",
    mic: "Microphone (you)", micHint: "empty = system default", sysOut: "Captured output (participants)", sysOutHint: "speaker loopback",
    default: "Default", join: "Join meeting", leave: "Leave meeting",
    voice: "Voice (speaking in the meeting)", ttsEnabled: "TTS enabled", outDevice: "Output device", outDeviceHint: "point to the virtual audio cable",
    piperModel: "Piper model (.onnx)", testAudio: "Save and test audio",
    connection: "Panel connection", backendUrl: "Backend URL", backendUrlHint: "empty = same origin; set it to monitor a remote agent",
    panelKey: "Panel API key", panelKeyHint: "if the backend requires authentication", applyConn: "Apply connection",
    liveBadge: "Applied live, no restart", saveCfg: "Save configuration",
    loadFail: "Could not load the configuration.", saveOk: "Configuration saved!", saveFail: "Failed to save the configuration.",
    connUpdated: "Connection updated — reconnecting…", toneSent: "Tone sent to the output device.",
    audioFail: "Audio output unavailable: {{err}}.", testErr: "Error testing the connection.",
  },
};

const es: typeof pt = {
  common: { save: "Guardar", cancel: "Cancelar", retry: "Reintentar", loading: "Cargando…", apply: "Aplicar" },
  tabs: { live: "Reunión en vivo", dashboard: "Panel ejecutivo", kb: "Conocimiento", settings: "Configuración" },
  app: {
    subtitle: "asistente agéntica de reuniones",
    serverError: "No fue posible conectar con el servidor.",
    backoffice:
      "Modo Backoffice — monitoreando un agente. Los controles de captura/voz están en la máquina que participa de la reunión (rol “Cliente”).",
  },
  status: {
    remote: "remoto", inMeeting: "● en la reunión", connector: "conector",
    role: { client: "Cliente", backoffice: "Backoffice" },
    state: { idle: "En espera", listening: "Escuchando", processing: "Procesando", speaking: "Hablando", waiting: "Esperando" },
    conn: { connecting: "conectando…", connected: "conectado", reconnecting: "reconectando…", offline: "sin conexión" },
    themeLight: "Tema claro", themeDark: "Tema oscuro",
  },
  mode: {
    silent: "Silenciosa", copilot: "Copiloto", participant: "Participante", auto: "Auto-intervención",
    silentHint: "Solo escucha y transcribe", copilotHint: "Insights solo para ti",
    participantHint: "Puede hablar (con autorización)", autoHint: "Puede intervenir sola",
    confirmTitle: "¿Activar Auto-intervención?",
    confirmBody:
      "En modo Auto-intervención la IA puede emitir alertas proactivas y proponer intervenciones automáticamente al detectar riesgos o contradicciones. Hablar en la reunión sigue requiriendo tu autorización. ¿Continuar?",
    confirmOk: "Activar",
  },
  controls: {
    start: "Iniciar captura", stop: "Detener captura", agent: "Analizar (agente)", agentTitle: "La IA decide qué análisis ejecutar",
    summary: "Resumir ahora", questions: "Sugerir preguntas", risks: "Riesgos y oportunidades",
    sentiment: "Sentimiento", score: "Puntuación", coaching: "Coaching", actionItems: "Tareas",
    finalSummary: "Resumen final / acta", exportAta: "Exportar acta", viewAta: "Ver acta", notion: "Enviar a Notion",
    notionTitle: "Publicar el acta como página en Notion (requiere configuración)",
  },
  consent: {
    text: "Esta sesión captura y transcribe el audio de la reunión. Asegura el consentimiento de los participantes antes de iniciar la captura.",
    keyPlaceholder: "API key (si se requiere)", agree: "Entiendo y acepto",
  },
  chat: { title: "Conversar con la IA (privado)", empty: "Pregunta algo sobre la reunión o pide una opinión.", typing: "escribiendo…", placeholder: "Mensaje para la IA…", send: "Enviar" },
  voice: {
    title: "Participación por voz (con autorización)",
    enableHint: "Activa el modo Participante para que la IA hable en la reunión.",
    proposeAnswer: "Proponer respuesta", proposeQuestion: "Proponer pregunta", proposeComment: "Proponer comentario",
    speaking: "Hablando en la reunión…",
    reviewHint: "Propuesta de la IA ({{kind}}) — revisa antes de autorizar (Ctrl+Enter para autorizar):",
    authorize: "Autorizar y hablar", discard: "Descartar",
    idle: "Solicita una intervención arriba. La IA redacta el texto; tú revisas y autorizas.",
  },
  transcript: {
    title: "Conversación en tiempo real", search: "Buscar…",
    emptyNone: "Sin voz todavía. Inicia la captura o escribe abajo para simular.",
    emptySearch: "Sin resultados para la búsqueda.", simulate: "Escribe una frase para simular…", send: "Enviar",
  },
  panels: {
    summaryRecent: "Resumen reciente", summaryWin: "Resumen (últimos {{min}} min)", noSummary: "Aún no hay resumen.",
    themes: "Sin temas.", decisions: "Decisiones", nextSteps: "Próximos pasos",
    insights: "Insights · Riesgos · Oportunidades", noAnalysis: "Aún no hay análisis.",
    risks: "Riesgos", noRisks: "Sin riesgos.", opportunities: "Oportunidades", contradictions: "Contradicciones",
    missingInfo: "Información faltante", none: "Ninguna.",
    finalTitle: "Resumen final · Acta", pending: "Pendientes", futureQuestions: "Preguntas futuras",
    interventions: "Auto-intervenciones",
    actionItems: "Tareas", noActions: "Aún no se detectaron tareas.",
    questions: "Preguntas sugeridas", askQuestions: "Haz clic en “Sugerir preguntas”.", saveNote: "guardar",
    climate: "Clima · Sentimiento", positive: "{{pct}}% positivo",
    scoreTitle: "Puntuación de la reunión", howToImprove: "Cómo mejorar",
    coachingTitle: "Coaching · Participación", rhythm: "Ritmo", clarity: "Claridad",
    strengths: "Fortalezas", toImprove: "A mejorar", participants: "Participantes",
  },
  dashboard: {
    title: "Panel ejecutivo", refresh: "Actualizar", loadError: "No fue posible cargar el panel.",
    avgScore: "Puntuación media", sentimentTrend: "Tendencia de sentimiento", noRecords: "Sin registros.",
    meetings: "Reuniones", inMemory: "guardadas en memoria",
    modelUsage: "Uso del modelo (reunión actual)", cost: "costo estimado", tokens: "tokens", calls: "llamadas", latency: "latencia media",
    recurringThemes: "Temas recurrentes", noThemes: "Aún no hay temas.",
    recentDecisions: "Decisiones recientes", noDecisions: "Sin decisiones registradas.",
    history: "Historial de reuniones", viewAta: "ver acta",
  },
  settings: {
    llm: "Modelo de IA (LLM)", provider: "Proveedor", model: "Modelo", baseUrl: "Base URL",
    baseUrlHintCompat: "Obligatorio para OpenAI Compatible (ej.: http://localhost:11434/v1)",
    baseUrlHint: "Opcional: proxy / endpoint self-hosted", apiKey: "API key",
    keyConfigured: "configurada ({{hint}})", keyNot: "no configurada", keyNotLocal: "no configurada (servidores locales pueden no requerirla)",
    keepBlank: "•••• (déjalo en blanco para mantener)", temperature: "Temperatura", maxTokens: "Máx. tokens",
    testConn: "Guardar y probar conexión",
    transcription: "Transcripción (Whisper)", procDevice: "Dispositivo de procesamiento", language: "Idioma", langAuto: "vacío = detección automática",
    meeting: "Reunión — cómo entra y escucha la IA", connector: "Conector",
    connectorTeamsHint: "Bot oficial de Teams vía Azure (entra/sale; el audio en vivo requiere app-hosted media)",
    connectorLoopHint: "Audio del sistema + cable virtual — funciona en cualquier plataforma",
    connectorLoop: "Loopback + cable virtual (recomendado)", connectorTeams: "Bot oficial de Teams (Azure)",
    mic: "Micrófono (tú)", micHint: "vacío = predeterminado del sistema", sysOut: "Salida capturada (participantes)", sysOutHint: "loopback del altavoz",
    default: "Predeterminado", join: "Entrar a la reunión", leave: "Salir de la reunión",
    voice: "Voz (hablar en la reunión)", ttsEnabled: "TTS habilitado", outDevice: "Dispositivo de salida", outDeviceHint: "apunta al cable de audio virtual",
    piperModel: "Modelo Piper (.onnx)", testAudio: "Guardar y probar audio",
    connection: "Conexión del panel", backendUrl: "URL del backend", backendUrlHint: "vacío = mismo origen; complétalo para monitorear un agente remoto",
    panelKey: "API key del panel", panelKeyHint: "si el backend requiere autenticación", applyConn: "Aplicar conexión",
    liveBadge: "Aplicado en vivo, sin reiniciar", saveCfg: "Guardar configuración",
    loadFail: "No fue posible cargar la configuración.", saveOk: "¡Configuración guardada!", saveFail: "Error al guardar la configuración.",
    connUpdated: "Conexión actualizada — reconectando…", toneSent: "Tono enviado al dispositivo de salida.",
    audioFail: "Salida de audio no disponible: {{err}}.", testErr: "Error al probar la conexión.",
  },
};

const stored = typeof localStorage !== "undefined" ? localStorage.getItem("lang") : null;

void i18n.use(initReactI18next).init({
  resources: { pt: { translation: pt }, en: { translation: en }, es: { translation: es } },
  lng: stored || "pt",
  fallbackLng: "pt",
  interpolation: { escapeValue: false },
});

export const LANGS = [
  { id: "pt", label: "PT" },
  { id: "en", label: "EN" },
  { id: "es", label: "ES" },
] as const;

export function setLang(lng: string): void {
  void i18n.changeLanguage(lng);
  if (typeof localStorage !== "undefined") localStorage.setItem("lang", lng);
}

export default i18n;
