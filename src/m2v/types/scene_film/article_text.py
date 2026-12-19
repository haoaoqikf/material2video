"""文章正文提取与非空计数；文章输入只读取作品根目录的 article.md。"""
from __future__ import annotations

from pathlib import Path

from m2v.core.text import count_characters  # noqa: F401 - 本模块的公开入口，调用方按 article_text.count_characters 使用
from m2v.core.errors import M2VError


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
        raise M2VError(
            "发现旧采用稿 article.accepted.md；请将当前采用的文字整理为 article.md 后重新进行语义审查"
        )
    return root / "article.md"
