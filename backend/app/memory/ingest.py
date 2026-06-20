"""Ingestão da base de conhecimento (PDFs/notas) — Fase 2.

Esqueleto: lê arquivos da persona (`knowledge_base.paths`), quebra em trechos e
(na Fase 2) gera embeddings locais para busca semântica. Por ora apenas extrai
texto, deixando o ponto de extensão pronto.
"""
from __future__ import annotations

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
    words = text.split()
    chunks: list[str] = []
    i = 0
    while i < len(words):
        chunks.append(" ".join(words[i : i + size]))
        i += size - overlap
    return [c for c in chunks if c.strip()]


def ingest_paths(paths: list[str]) -> list[str]:
    """Devolve a lista de trechos extraídos de todos os documentos."""
    out: list[str] = []
    for path in paths:
        out.extend(chunk(read_text(path)))
    return out
