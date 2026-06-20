"""Exportar a ata da reunião para o Notion (integração opcional).

`markdown_to_blocks` converte o Markdown da ata (gerado em `main._render_ata_markdown`)
em blocos da API do Notion e é testável sem rede. `publish_ata` faz a chamada real
(import tardio do `notion_client`, no mesmo padrão "opcional" do STT/TTS).
"""
from __future__ import annotations

from typing import Any

MAX_TEXT = 2000  # limite de caracteres por rich_text no Notion
MAX_CHILDREN = 100  # limite de blocos filhos por chamada


def _rich(text: str) -> list[dict[str, Any]]:
    return [{"type": "text", "text": {"content": text[:MAX_TEXT]}}]


def _block(kind: str, text: str) -> dict[str, Any]:
    return {"object": "block", "type": kind, kind: {"rich_text": _rich(text)}}


def markdown_to_blocks(md: str) -> list[dict[str, Any]]:
    """Conversão simples de Markdown para blocos do Notion."""
    blocks: list[dict[str, Any]] = []
    in_code = False
    code_lines: list[str] = []

    for line in (md or "").splitlines():
        if line.startswith("```"):
            if in_code:  # fecha o bloco de código
                blocks.append(
                    {
                        "object": "block",
                        "type": "code",
                        "code": {
                            "rich_text": _rich("\n".join(code_lines)),
                            "language": "plain text",
                        },
                    }
                )
                code_lines = []
            in_code = not in_code
            continue
        if in_code:
            code_lines.append(line)
            continue

        stripped = line.strip()
        if not stripped:
            continue
        if stripped.startswith("### "):
            blocks.append(_block("heading_3", stripped[4:]))
        elif stripped.startswith("## "):
            blocks.append(_block("heading_2", stripped[3:]))
        elif stripped.startswith("# "):
            blocks.append(_block("heading_1", stripped[2:]))
        elif stripped.startswith(("- ", "* ")):
            blocks.append(_block("bulleted_list_item", stripped[2:]))
        else:
            blocks.append(_block("paragraph", stripped))

    return blocks


def publish_ata(title: str, md: str, api_key: str, parent_page_id: str) -> str:
    """Cria uma página no Notion com a ata. Retorna a URL da página."""
    from notion_client import Client  # import tardio (extra opcional)

    client = Client(auth=api_key)
    page = client.pages.create(
        parent={"page_id": parent_page_id},
        properties={"title": {"title": _rich(title)}},
        children=markdown_to_blocks(md)[:MAX_CHILDREN],
    )
    return page.get("url", "")
