"""Ferramentas de análise da reunião.

Cada função recebe o provedor de LLM e o texto da transcrição e devolve uma
estrutura previsível. São usadas tanto pelo motor (chamadas diretas) quanto,
futuramente, expostas como tools para o loop agêntico.
"""
from __future__ import annotations

from typing import Any

from ..llm.base import LLMProvider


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
"""
    return await llm.generate_json(system, prompt)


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
"""
    return await llm.generate_json(system, prompt)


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
    return await llm.generate_json(system, prompt)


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
