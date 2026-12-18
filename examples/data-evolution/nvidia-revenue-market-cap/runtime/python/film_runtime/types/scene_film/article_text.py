"""文章正文提取与非空计数；文章输入只读取作品根目录的 article.md。"""
from __future__ import annotations

from pathlib import Path

from film_runtime.core.text import count_characters as count_characters
from film_runtime.core.errors import VideoError


def extract_body(text: str) -> str:
    """移除第一个非空行上的 Markdown 一级标题；不猜测普通文本首行是标题。"""
    lines = text.splitlines()
    for index, line in enumerate(lines):
        if line.strip():
            if line.startswith("# ") and line[2:].strip():
                return "\n".join(lines[index + 1 :])
            break
    return text


def active_source(article_dir: str | Path) -> Path:
    """文章输入只接受 article.md；发现旧采用稿时明确拒绝，不静默换稿。"""
    root = Path(article_dir)
    if (root / "article.accepted.md").exists():
        raise VideoError(
            "发现旧采用稿 article.accepted.md；请将当前采用的文字整理为 article.md 后重新进行语义审查"
        )
    return root / "article.md"
