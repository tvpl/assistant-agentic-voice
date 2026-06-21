"""Ingestão da base de conhecimento (PDFs/notas) — Fase 2.

Esqueleto: lê arquivos da persona (`knowledge_base.paths`), quebra em trechos e
(na Fase 2) gera embeddings locais para busca semântica. Por ora apenas extrai
texto, deixando o ponto de extensão pronto.
"""
from __future__ import annotations

import re
from pathlib import Path


def read_text(path: str) -> str:
    p = Path(path)
    if not p.exists():
        return ""
    if p.suffix.lower() == ".pdf":
        try:
            from pypdf import PdfReader

            reader = PdfReader(str(p))
            return "\n".join(page.extract_text() or "" for page in reader.pages)
        except Exception:
            return ""
    return p.read_text(encoding="utf-8", errors="ignore")


def chunk(text: str, size: int = 800, overlap: int = 100) -> list[str]:
    """Quebra o texto em trechos de ~`size` palavras, respeitando fronteiras de
    sentença (não corta no meio de uma frase) e com sobreposição entre trechos.

    Sentenças maiores que `size` são divididas por janelas de palavras.
    """
    sentences = re.split(r"(?<=[.!?])\s+", (text or "").strip())
    units: list[str] = []
    for sent in sentences:
        w = sent.split()
        if not w:
            continue
        if len(w) <= size:
            units.append(sent)
        else:
            for i in range(0, len(w), size):
                units.append(" ".join(w[i : i + size]))

    chunks: list[str] = []
    cur: list[str] = []
    cur_words = 0
    for unit in units:
        n = len(unit.split())
        if cur and cur_words + n > size:
            chunks.append(" ".join(cur))
            # sobreposição: mantém as últimas ~`overlap` palavras no próximo trecho
            tail = " ".join(cur).split()[-overlap:] if overlap > 0 else []
            cur = tail[:]
            cur_words = len(tail)
        cur.append(unit)
        cur_words += n
    if cur:
        chunks.append(" ".join(cur))
    return [c.strip() for c in chunks if c.strip()]


def ingest_paths(paths: list[str]) -> list[str]:
    """Devolve a lista de trechos extraídos de todos os documentos."""
    out: list[str] = []
    for path in paths:
        out.extend(chunk(read_text(path)))
    return out
