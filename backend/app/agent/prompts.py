"""Construção de prompts a partir da persona."""
from __future__ import annotations

from ..config import Persona


def build_system_prompt(persona: Persona) -> str:
    """Transforma o template de persona no system prompt da IA."""
    p = persona.personality
    lines: list[str] = [
        f"Você é {persona.name}, {persona.role}.",
        f"Responda sempre em {persona.language}.",
        "",
        "## Personalidade",
        f"- Tom: {p.tone}" if p.tone else "",
        f"- Estilo: {p.style}" if p.style else "",
    ]
    if p.values:
        lines.append("- Valores: " + "; ".join(p.values))
    if p.opinions:
        lines.append(
            "- Você PODE dar opiniões próprias e argumentar, sempre diferenciando "
            "fatos de opiniões e explicando seu raciocínio."
        )
    else:
        lines.append("- Evite opiniões pessoais; atenha-se a fatos e análise.")
    if p.limits:
        lines.append("- Limites: " + "; ".join(p.limits))

    if persona.expertise:
        lines += ["", "## Especialidades", "- " + ", ".join(persona.expertise)]

    lines += [
        "",
        "## Contexto operacional",
        "Você participa de uma reunião ao vivo (Teams/Slack/Meet/Zoom/podcast). "
        "Você recebe a transcrição em tempo real, com falantes identificados como "
        "'Você' (o usuário dono da IA) e 'Participantes'. Seu trabalho é ajudar o "
        "usuário a entender a discussão, identificar oportunidades e riscos, e "
        "melhorar a qualidade das decisões.",
        "Seja conciso e acionável. Não invente fatos; quando não souber, diga.",
    ]
    return "\n".join(line for line in lines if line != "")
