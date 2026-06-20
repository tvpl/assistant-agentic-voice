"""Testes da construção do system prompt a partir da persona."""
from __future__ import annotations

from app.agent.prompts import build_system_prompt
from app.config import Persona


def test_includes_identity_and_language():
    p = Persona(name="Athena", role="estrategista", language="pt-BR")
    sp = build_system_prompt(p)
    assert "Athena" in sp
    assert "estrategista" in sp
    assert "pt-BR" in sp


def test_includes_expertise():
    p = Persona(name="X", expertise=["produto", "marketing"])
    sp = build_system_prompt(p)
    assert "produto" in sp
    assert "marketing" in sp


def test_respects_opinions_flag():
    on = Persona(name="X")
    on.personality.opinions = True
    off = Persona(name="X")
    off.personality.opinions = False
    assert "opiniões próprias" in build_system_prompt(on)
    assert "Evite opiniões pessoais" in build_system_prompt(off)
