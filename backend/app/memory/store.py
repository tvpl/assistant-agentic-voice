"""Memória de longo prazo — base estruturada (SQLite).

Fase 1: persiste reuniões, resumos e insights/decisões salvas pelo usuário.
Fase 2: acrescenta busca vetorial (lancedb + sentence-transformers) sobre os
mesmos registros para recuperação semântica de contexto.
"""
from __future__ import annotations

import json
import sqlite3
import time
from pathlib import Path
from typing import Any

SCHEMA = """
CREATE TABLE IF NOT EXISTS meetings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at REAL NOT NULL,
    title TEXT
);
CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    meeting_id INTEGER,
    kind TEXT NOT NULL,          -- summary | insight | decision | question
    payload TEXT NOT NULL,       -- JSON
    created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source TEXT,                 -- arquivo/origem do trecho
    title TEXT,                  -- título/rótulo opcional
    text TEXT NOT NULL,
    created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS segments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    meeting_id INTEGER,
    speaker TEXT NOT NULL,
    text TEXT NOT NULL,
    ts REAL NOT NULL
);
"""


class MemoryStore:
    def __init__(self, data_dir: str, ephemeral: bool = False) -> None:
        self.ephemeral = ephemeral
        self.data_dir = data_dir
        if ephemeral:
            # Nada vai para o disco: banco em memória e índice vetorial inerte.
            self.path = ":memory:"
            self._conn = sqlite3.connect(self.path, check_same_thread=False)
            self._vector = _NullVector()
        else:
            Path(data_dir).mkdir(parents=True, exist_ok=True)
            self.path = str(Path(data_dir) / "memory.db")
            self._conn = sqlite3.connect(self.path, check_same_thread=False)
            self._vector = _VectorIndex(data_dir)
        self._conn.executescript(SCHEMA)
        self._migrate()
        self._conn.commit()

    def _migrate(self) -> None:
        """Migrações leves e idempotentes para bancos pré-existentes."""
        try:
            cols = {r[1] for r in self._conn.execute("PRAGMA table_info(documents)")}
            if "title" not in cols:
                self._conn.execute("ALTER TABLE documents ADD COLUMN title TEXT")
        except sqlite3.OperationalError:
            pass

    def start_meeting(self, title: str | None = None) -> int:
        cur = self._conn.execute(
            "INSERT INTO meetings (started_at, title) VALUES (?, ?)",
            (time.time(), title),
        )
        self._conn.commit()
        return int(cur.lastrowid)

    def save_note(self, meeting_id: int | None, kind: str, payload: dict[str, Any]) -> None:
        self._conn.execute(
            "INSERT INTO notes (meeting_id, kind, payload, created_at) VALUES (?, ?, ?, ?)",
            (meeting_id, kind, json.dumps(payload, ensure_ascii=False), time.time()),
        )
        self._conn.commit()

    def recent_notes(self, kind: str | None = None, limit: int = 50) -> list[dict]:
        if kind:
            rows = self._conn.execute(
                "SELECT kind, payload, created_at FROM notes WHERE kind=? "
                "ORDER BY created_at DESC LIMIT ?",
                (kind, limit),
            ).fetchall()
        else:
            rows = self._conn.execute(
                "SELECT kind, payload, created_at FROM notes "
                "ORDER BY created_at DESC LIMIT ?",
                (limit,),
            ).fetchall()
        return [
            {"kind": k, "payload": json.loads(p), "created_at": c} for k, p, c in rows
        ]

    def notes_for_meeting(
        self, meeting_id: int, kinds: list[str] | None = None, limit: int = 200
    ) -> list[dict[str, Any]]:
        """Notas de uma reunião específica (mais recentes primeiro)."""
        if kinds:
            placeholders = ",".join("?" for _ in kinds)
            rows = self._conn.execute(
                f"SELECT kind, payload, created_at FROM notes "
                f"WHERE meeting_id=? AND kind IN ({placeholders}) "
                "ORDER BY created_at DESC LIMIT ?",
                (meeting_id, *kinds, limit),
            ).fetchall()
        else:
            rows = self._conn.execute(
                "SELECT kind, payload, created_at FROM notes WHERE meeting_id=? "
                "ORDER BY created_at DESC LIMIT ?",
                (meeting_id, limit),
            ).fetchall()
        return [
            {"kind": k, "payload": json.loads(p), "created_at": c} for k, p, c in rows
        ]

    # --- transcrição persistida (sobrevive a restart) --------------------
    def add_segment(self, meeting_id: int | None, speaker: str, text: str, ts: float) -> None:
        self._conn.execute(
            "INSERT INTO segments (meeting_id, speaker, text, ts) VALUES (?, ?, ?, ?)",
            (meeting_id, speaker, text, ts),
        )
        self._conn.commit()

    def segments_for_meeting(self, meeting_id: int) -> list[dict[str, Any]]:
        rows = self._conn.execute(
            "SELECT speaker, text, ts FROM segments WHERE meeting_id=? ORDER BY ts ASC",
            (meeting_id,),
        ).fetchall()
        return [{"speaker": s, "text": t, "ts": ts} for s, t, ts in rows]

    def latest_meeting(self) -> dict[str, Any] | None:
        rows = self.list_meetings(limit=1)
        return rows[0] if rows else None

    def get_meeting(self, meeting_id: int) -> dict[str, Any] | None:
        row = self._conn.execute(
            "SELECT id, started_at, title FROM meetings WHERE id=?",
            (meeting_id,),
        ).fetchone()
        if not row:
            return None
        return {"id": row[0], "started_at": row[1], "title": row[2]}

    def list_meetings(self, limit: int = 20) -> list[dict[str, Any]]:
        rows = self._conn.execute(
            "SELECT id, started_at, title FROM meetings ORDER BY started_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
        return [{"id": i, "started_at": s, "title": t} for i, s, t in rows]

    def aggregate_notes(self, kinds: list[str], limit: int = 200) -> list[dict[str, Any]]:
        """Devolve notas de longo prazo de certos tipos (para o dashboard)."""
        placeholders = ",".join("?" for _ in kinds)
        rows = self._conn.execute(
            f"SELECT kind, payload, created_at FROM notes WHERE kind IN ({placeholders}) "
            "ORDER BY created_at DESC LIMIT ?",
            (*kinds, limit),
        ).fetchall()
        return [
            {"kind": k, "payload": json.loads(p), "created_at": c} for k, p, c in rows
        ]

    # --- base de conhecimento / recuperação semântica ---------------------
    def add_documents(
        self, texts: list[str], source: str | None = None, title: str | None = None
    ) -> int:
        """Indexa trechos de texto (base de conhecimento, atas) para recuperação.

        Deduplica: trechos de texto idêntico já presentes são ignorados.
        """
        added = 0
        for t in texts:
            t = (t or "").strip()
            if not t:
                continue
            exists = self._conn.execute(
                "SELECT 1 FROM documents WHERE text=? LIMIT 1", (t,)
            ).fetchone()
            if exists:
                continue
            self._conn.execute(
                "INSERT INTO documents (source, title, text, created_at) VALUES (?, ?, ?, ?)",
                (source, title, t, time.time()),
            )
            self._vector.add(t)
            added += 1
        self._conn.commit()
        self._vector.flush()
        return added

    def list_documents(self, limit: int = 100) -> list[dict[str, Any]]:
        rows = self._conn.execute(
            "SELECT id, source, title, substr(text, 1, 160), created_at "
            "FROM documents ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
        return [
            {"id": i, "source": s, "title": t, "preview": p, "created_at": c}
            for i, s, t, p, c in rows
        ]

    def delete_document(self, doc_id: int) -> bool:
        cur = self._conn.execute("DELETE FROM documents WHERE id=?", (doc_id,))
        self._conn.commit()
        return cur.rowcount > 0

    def search(self, query: str, k: int = 4) -> list[str]:
        """Recupera os k trechos mais relevantes para a query (busca híbrida).

        Combina busca vetorial (semântica) com busca por palavra-chave (LIKE),
        priorizando os resultados semânticos e completando com os léxicos,
        deduplicando. Sem extras vetoriais instalados, equivale ao fallback por
        palavra-chave.
        """
        query = (query or "").strip()
        if not query:
            return []
        vector_hits = self._vector.search(query, k)
        keyword_hits = self._keyword_search(query, k)

        merged: list[str] = []
        seen: set[str] = set()
        for hit in [*vector_hits, *keyword_hits]:
            key = (hit or "").strip()
            if key and key not in seen:
                seen.add(key)
                merged.append(hit)
            if len(merged) >= k:
                break
        return merged

    def _keyword_search(self, query: str, k: int) -> list[str]:
        import re

        words = re.findall(r"\w+", query.lower(), flags=re.UNICODE)
        terms = [w for w in words if len(w) > 3][:6]
        if not terms:
            return []
        clause = " OR ".join("LOWER(text) LIKE ?" for _ in terms)
        params = [f"%{t}%" for t in terms]
        rows = self._conn.execute(
            f"SELECT text FROM documents WHERE {clause} "
            "ORDER BY created_at DESC LIMIT ?",
            (*params, k),
        ).fetchall()
        return [r[0] for r in rows]


class _NullVector:
    """Índice vetorial inerte (modo efêmero): nada é indexado nem persistido."""

    def add(self, text: str) -> None:
        return

    def flush(self) -> None:
        return

    def search(self, query: str, k: int) -> list[str]:
        return []


class _VectorIndex:
    """Índice vetorial opcional (lancedb + sentence-transformers).

    Import tardio: se os extras de memória não estiverem instalados, fica inerte
    e o `MemoryStore` cai no fallback por palavra-chave. Mesmo padrão lazy do STT.
    """

    def __init__(self, data_dir: str) -> None:
        self.data_dir = data_dir
        self._model = None
        self._table = None
        self._available: bool | None = None

    def _ensure(self) -> bool:
        if self._available is not None:
            return self._available
        try:
            import lancedb
            from sentence_transformers import SentenceTransformer

            self._model = SentenceTransformer("all-MiniLM-L6-v2")
            db = lancedb.connect(str(Path(self.data_dir) / "lancedb"))
            self._db = db
            self._table = None  # criado no primeiro add
            self._available = True
        except Exception:
            self._available = False
        return self._available

    def _embed(self, text: str) -> list[float]:
        return self._model.encode(text).tolist()  # type: ignore[union-attr]

    def add(self, text: str) -> None:
        if not self._ensure():
            return
        vec = self._embed(text)
        if self._table is None:
            self._table = self._db.create_table(
                "documents",
                data=[{"vector": vec, "text": text}],
                mode="overwrite" if "documents" not in self._db.table_names() else "append",
            )
        else:
            self._table.add([{"vector": vec, "text": text}])

    def flush(self) -> None:  # lancedb persiste a cada add; nada a fazer.
        return

    def search(self, query: str, k: int) -> list[str]:
        if not self._ensure() or self._table is None:
            return []
        try:
            res = self._table.search(self._embed(query)).limit(k).to_list()
            return [r["text"] for r in res]
        except Exception:
            return []
