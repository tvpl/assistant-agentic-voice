"""Configuração central de logging estruturado.

Um único logger raiz (`meetingai`) usado por todo o backend. Em vez de falhas
silenciosas (`except: pass`), os módulos logam com nível apropriado, o que torna
o sistema observável em dev e em produção.
"""
from __future__ import annotations

import logging
import os

LOGGER_NAME = "meetingai"

_FORMAT = "%(asctime)s | %(levelname)-7s | %(name)s | %(message)s"
_configured = False


def setup_logging(level: str | None = None) -> logging.Logger:
    """Configura o logger raiz da aplicação (idempotente)."""
    global _configured
    logger = logging.getLogger(LOGGER_NAME)
    if _configured:
        return logger

    lvl = (level or os.getenv("LOG_LEVEL", "INFO")).upper()
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter(_FORMAT))
    logger.addHandler(handler)
    logger.setLevel(getattr(logging, lvl, logging.INFO))
    logger.propagate = False
    _configured = True
    return logger


def get_logger(name: str | None = None) -> logging.Logger:
    """Retorna um logger filho do logger raiz da aplicação."""
    setup_logging()
    if name:
        return logging.getLogger(f"{LOGGER_NAME}.{name}")
    return logging.getLogger(LOGGER_NAME)
