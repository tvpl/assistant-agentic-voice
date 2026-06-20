"""Schemas das saídas das ferramentas (validação + defaults).

As ferramentas pedem JSON ao modelo; aqui validamos e preenchemos defaults para
que a UI nunca receba campos faltando. Se o payload não casar (ex.: fallback
`_raw`), devolvemos o dado original sem quebrar.
"""
from __future__ import annotations

from typing import Any, Type, TypeVar

from pydantic import BaseModel, Field, ValidationError


class SummaryOut(BaseModel):
    temas: list[str] = Field(default_factory=list)
    decisoes: list[str] = Field(default_factory=list)
    duvidas: list[str] = Field(default_factory=list)
    proximos_passos: list[str] = Field(default_factory=list)
    resumo: str = ""


class QuestionItem(BaseModel):
    pergunta: str = ""
    motivo: str = ""


class QuestionsOut(BaseModel):
    perguntas: list[QuestionItem] = Field(default_factory=list)


class RiskItem(BaseModel):
    item: str = ""
    severidade: str = ""
    ts: float | None = None  # timestamp do trecho que originou (citação)


class InsightsOut(BaseModel):
    riscos: list[RiskItem] = Field(default_factory=list)
    contradicoes: list[str] = Field(default_factory=list)
    oportunidades: list[str] = Field(default_factory=list)
    informacoes_faltantes: list[str] = Field(default_factory=list)


class ActionItem(BaseModel):
    acao: str = ""
    responsavel: str | None = None
    prazo: str | None = None


class ActionItemsOut(BaseModel):
    acoes: list[ActionItem] = Field(default_factory=list)


T = TypeVar("T", bound=BaseModel)


def coerce(model: Type[T], data: dict[str, Any]) -> dict[str, Any]:
    """Valida `data` contra `model` e devolve dict com defaults preenchidos.

    Mantém o dado original quando não for validável (ex.: fallback `_raw`).
    """
    if not isinstance(data, dict) or "_raw" in data:
        return data
    try:
        return model.model_validate(data).model_dump()
    except ValidationError:
        return data
