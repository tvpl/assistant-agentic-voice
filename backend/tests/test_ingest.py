"""Testes de ingestão de documentos (leitura, chunking)."""
from __future__ import annotations

from app.memory.ingest import chunk, ingest_paths, read_text


def test_read_text_txt_and_md(tmp_path):
    f = tmp_path / "nota.md"
    f.write_text("# Título\nconteúdo da nota", encoding="utf-8")
    assert "conteúdo da nota" in read_text(str(f))


def test_read_text_missing_returns_empty(tmp_path):
    assert read_text(str(tmp_path / "naoexiste.txt")) == ""


def test_chunk_overlap():
    words = " ".join(str(i) for i in range(500))
    chunks = chunk(words, size=100, overlap=20)
    assert len(chunks) > 1
    # Há sobreposição entre trechos consecutivos.
    first_tail = chunks[0].split()[-20:]
    second_head = chunks[1].split()[:20]
    assert first_tail == second_head


def test_ingest_paths_aggregates(tmp_path):
    a = tmp_path / "a.txt"
    b = tmp_path / "b.txt"
    a.write_text("alpha " * 300, encoding="utf-8")
    b.write_text("beta " * 300, encoding="utf-8")
    out = ingest_paths([str(a), str(b), str(tmp_path / "missing.txt")])
    assert out
    assert any("alpha" in c for c in out)
    assert any("beta" in c for c in out)
