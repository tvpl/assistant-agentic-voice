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
"""


class MemoryStore:
    def __init__(self, data_dir: str) -> None:
        Path(data_dir).mkdir(parents=True, exist_ok=True)
        self.path = str(Path(data_dir) / "memory.db")
        self._conn = sqlite3.connect(self.path, check_same_thread=False)
        self._conn.executescript(SCHEMA)
        self._conn.commit()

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
