"""Ferramentas de análise da reunião.

Cada função recebe o provedor de LLM e o texto da transcrição e devolve uma
estrutura previsível. São usadas tanto pelo motor (chamadas diretas) quanto,
futuramente, expostas como tools para o loop agêntico.
"""
from __future__ import annotations

from typing import Any

from ..llm.base import LLMProvider, ToolSpec
from . import schemas

_EMPTY_SCHEMA = {"type": "object", "properties": {}}


def tool_specs() -> list[ToolSpec]:
    """Ferramentas que o loop agêntico pode invocar (uma por análise)."""
    return [
        ToolSpec("summarize", "Resume o trecho recente da reunião.", _EMPTY_SCHEMA),
        ToolSpec(
            "identify_risks",
            "Identifica riscos, contradições e oportunidades.",
            _EMPTY_SCHEMA,
        ),
        ToolSpec("generate_questions", "Sugere perguntas relevantes.", _EMPTY_SCHEMA),
        ToolSpec(
            "extract_action_items", "Extrai action items acordados.", _EMPTY_SCHEMA
        ),
    ]


async def summarize(
    llm: LLMProvider, system: str, transcript: str, window_label: str = "trecho"
) -> dict[str, Any]:
    """Resumo de um trecho da reunião."""
    prompt = f"""A seguir está a transcrição de um {window_label} de uma reunião.

TRANSCRIÇÃO:
\"\"\"
{transcript}
\"\"\"

Produza um resumo no formato JSON com as chaves:
- "temas": lista de temas discutidos (strings curtas)
- "decisoes": lista de decisões tomadas (strings)
- "duvidas": lista de dúvidas/pontos em aberto (strings)
- "proximos_passos": lista de próximas ações (strings)
- "resumo": parágrafo curto (2-4 frases) com a essência do trecho

Exemplo de formato:
{{"temas": ["preços"], "decisoes": ["adiar lançamento"], "duvidas": [],
  "proximos_passos": ["validar com jurídico"], "resumo": "..."}}
"""
    return schemas.coerce(schemas.SummaryOut, await llm.generate_json(system, prompt))


async def generate_questions(
    llm: LLMProvider, system: str, transcript: str, audience: str = "apresentador"
) -> dict[str, Any]:
    """Perguntas relevantes para fazer ao apresentador/entrevistado."""
    prompt = f"""Com base na transcrição abaixo de uma reunião, gere perguntas
relevantes, perspicazes e específicas que o usuário poderia fazer ao {audience}.
As perguntas devem aprofundar pontos importantes, expor riscos ou esclarecer
ambiguidades — nada genérico.

TRANSCRIÇÃO:
\"\"\"
{transcript}
\"\"\"

Responda em JSON com a chave:
- "perguntas": lista de objetos {{"pergunta": string, "motivo": string}}

Exemplo: {{"perguntas": [{{"pergunta": "Qual o orçamento?", "motivo": "expõe risco"}}]}}
"""
    return schemas.coerce(schemas.QuestionsOut, await llm.generate_json(system, prompt))


async def identify_risks(
    llm: LLMProvider, system: str, transcript: str
) -> dict[str, Any]:
    """Riscos, contradições e oportunidades no trecho."""
    prompt = f"""Analise a transcrição abaixo e identifique pontos de atenção.

TRANSCRIÇÃO:
\"\"\"
{transcript}
\"\"\"

Responda em JSON com as chaves:
- "riscos": lista de objetos {{"item": string, "severidade": "baixa|media|alta"}}
- "contradicoes": lista de strings (afirmações conflitantes detectadas)
- "oportunidades": lista de strings
- "informacoes_faltantes": lista de strings (dados importantes ainda não ditos)
"""
    return schemas.coerce(schemas.InsightsOut, await llm.generate_json(system, prompt))


async def extract_action_items(
    llm: LLMProvider, system: str, transcript: str
) -> dict[str, Any]:
    """Action items (tarefas) acordados na conversa, com responsável e prazo."""
    prompt = f"""Extraia da transcrição abaixo as AÇÕES/tarefas concretas acordadas
(não inclua ideias vagas — só compromissos reais).

TRANSCRIÇÃO:
\"\"\"
{transcript}
\"\"\"

Responda em JSON com a chave:
- "acoes": lista de objetos {{"acao": string, "responsavel": string|null, "prazo": string|null}}

Exemplo: {{"acoes": [{{"acao": "enviar proposta", "responsavel": "Ana", "prazo": "sexta"}}]}}
"""
    return schemas.coerce(schemas.ActionItemsOut, await llm.generate_json(system, prompt))


async def final_summary(
    llm: LLMProvider, system: str, transcript: str
) -> dict[str, Any]:
    """Ata/resumo executivo final da reunião inteira."""
    prompt = f"""A reunião terminou. Com base na transcrição completa abaixo,
produza um resumo executivo completo.

TRANSCRIÇÃO COMPLETA:
\"\"\"
{transcript}
\"\"\"

Responda em JSON com as chaves:
- "resumo_executivo": parágrafo
- "decisoes": lista de strings
- "proximas_acoes": lista de objetos {{"acao": string, "responsavel": string|null}}
- "riscos": lista de strings
- "oportunidades": lista de strings
- "perguntas_futuras": lista de strings
- "pendencias": lista de strings
"""
    return await llm.generate_json(system, prompt)


async def analyze_sentiment(
    llm: LLMProvider, system: str, transcript: str
) -> dict[str, Any]:
    """Sentimento / clima da conversa."""
    prompt = f"""Analise o CLIMA e o sentimento da conversa na transcrição abaixo.

TRANSCRIÇÃO:
\"\"\"
{transcript}
\"\"\"

Responda em JSON com as chaves:
- "clima": um de "positivo" | "neutro" | "tenso" | "negativo"
- "score": número de 0 a 1 (0 = muito negativo, 1 = muito positivo)
- "resumo": frase curta explicando o clima
- "por_falante": lista de objetos {{"falante": string, "clima": string}}
- "tensoes": lista de strings (momentos de tensão/desacordo, se houver)
"""
    return await llm.generate_json(system, prompt)


async def meeting_score(
    llm: LLMProvider, system: str, transcript: str
) -> dict[str, Any]:
    """Score de qualidade da reunião por dimensões."""
    prompt = f"""Avalie a QUALIDADE da reunião a partir da transcrição abaixo, de forma
crítica e construtiva.

TRANSCRIÇÃO:
\"\"\"
{transcript}
\"\"\"

Responda em JSON com as chaves:
- "nota_geral": inteiro de 0 a 100
- "dimensoes": objeto com inteiros 0..100 nas chaves
  {{"clareza", "decisoes", "foco", "participacao", "proximos_passos"}}
- "justificativa": frase curta
- "melhorias": lista de strings (o que faria a reunião ser melhor)
"""
    return await llm.generate_json(system, prompt)


async def coaching_feedback(
    llm: LLMProvider, system: str, transcript: str
) -> dict[str, Any]:
    """Feedback de apresentação e avaliação leve de participação."""
    prompt = f"""Com base na transcrição abaixo, dê um feedback de coaching de comunicação
para quem está apresentando e uma avaliação leve da participação.

TRANSCRIÇÃO:
\"\"\"
{transcript}
\"\"\"

Responda em JSON com as chaves:
- "apresentacao": objeto {{"ritmo": string, "clareza": string,
  "pontos_fortes": [string], "a_melhorar": [string]}}
- "participantes": lista de objetos {{"nome": string, "observacao": string}}
"""
    return await llm.generate_json(system, prompt)
