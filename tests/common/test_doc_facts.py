"""文档结构契约：链接可达、主规格有效、入口与能力目录一致。"""
from __future__ import annotations

import json
import re
import subprocess
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

import pytest

from guidance_docs import anchors


ROOT = Path(__file__).resolve().parents[2]


def tracked_paths(*patterns: str) -> set[Path]:
    try:
        output = subprocess.check_output(
            ["git", "ls-files", "-z", "--", *patterns], cwd=ROOT, text=True, encoding="utf-8"
        )
    except (OSError, subprocess.CalledProcessError):
        pytest.skip("需要 git 才能检查纳入版本管理的文档")
    return {ROOT / name for name in output.split("\0") if name}


def test_tracked_markdown_links_and_anchors_resolve() -> None:
    files = sorted(
        path for path in tracked_paths("*.md")
        if path.is_file() and "openspec/changes/archive/" not in path.as_posix()
    )
    anchor_cache = {path: anchors(path.read_text(encoding='utf-8')) for path in files}
    missing: list[str] = []
    for path in files:
        text = re.sub(r"```.*?```", "", path.read_text(encoding="utf-8"), flags=re.S)
        targets = re.findall(r"\[[^\]]*\]\(([^)\s]+)\)", text)
        targets.extend(re.findall(r"^\[[^\]\n]+\]:[ \t]*<?([^\s>]+)>?", text, flags=re.M))
        for target in targets:
            if target.startswith(("http://", "https://", "mailto:")):
                continue
            relative, _, fragment = target.partition("#")
            if not relative:
                continue
            resolved = (path.parent / relative).resolve()
            if not resolved.exists():
                missing.append(f"{path.relative_to(ROOT)} -> {target}（文件不存在）")
                continue
            if fragment and resolved.suffix == ".md":
                if re.fullmatch(r"L\d+(-L\d+)?", fragment):
                    continue  # GitHub 行号锚点，由渲染端解析，不是标题锚点
                if resolved in anchor_cache and fragment not in anchor_cache[resolved]:
                    missing.append(f"{path.relative_to(ROOT)} -> {target}（锚点不存在）")
    assert not missing, "\n".join(missing)


class GalleryMarkup(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.ids: set[str] = set()
        self.links: list[str] = []

    def handle_starttag(self, tag, attributes) -> None:
        values = dict(attributes)
        if identifier := values.get("id"):
            self.ids.add(identifier)
        self.links.extend(values[key] for key in ("href", "src", "poster") if values.get(key))


def test_gallery_links_and_media_resolve_in_a_clean_checkout() -> None:
    site = ROOT / "docs/site"
    tracked = tracked_paths()
    pages = {}
    for file in sorted(tracked):
        if file.is_relative_to(site) and file.suffix == ".html":
            markup = GalleryMarkup()
            markup.feed(file.read_text(encoding="utf-8"))
            pages[file] = markup
    assert site / "index.html" in pages

    github_prefix = "/haoaoqikf/material2video/blob/main/"
    problems = []
    for page, markup in pages.items():
        for link in markup.links:
            url = urlsplit(link)
            if url.netloc == "github.com" and url.path.startswith(github_prefix):
                target = ROOT / unquote(url.path.removeprefix(github_prefix))
            elif not (url.scheme or url.netloc):
                target = (page.parent / unquote(url.path)).resolve() if url.path else page
                if not target.is_relative_to(site):
                    problems.append(f"{page.name} -> {link}（越过 Pages 发布目录）")
                    continue
            else:
                continue
            if target not in tracked or not target.is_file():
                problems.append(f"{page.name} -> {link}（目标未入库）")
                continue
            if fragment := unquote(url.fragment):
                if target in pages and fragment not in pages[target].ids:
                    problems.append(f"{page.name} -> {link}（页面锚点不存在）")
                if target.suffix == ".md" and fragment not in anchors(target.read_text(encoding="utf-8")):
                    problems.append(f"{page.name} -> {link}（文档锚点不存在）")
    assert not problems, "\n".join(problems)


def test_open_specs_are_retired_only_through_archive() -> None:
    specs = sorted((ROOT / "openspec/specs").glob("*/spec.md"))
    assert specs, "至少应有一个现行主规格"
    empty = [path.relative_to(ROOT).as_posix() for path in specs if "## Purpose" not in path.read_text(encoding="utf-8")]
    assert not empty, f"主规格缺少 Purpose: {empty}"


def test_config_type_list_matches_catalog() -> None:
    catalog = json.loads((ROOT / "src/m2v/type_system/catalog.json").read_text(encoding="utf-8"))
    names = {row["name"] for row in catalog["types"]}
    config = (ROOT / "openspec/config.yaml").read_text(encoding="utf-8")
    missing = sorted(name for name in names if name not in config)
    assert not missing, f"openspec/config.yaml 缺少类型: {missing}"
    stale = [name for name in ("housing-timeseries",) if name in config]
    assert not stale, f"openspec/config.yaml 仍含已移除类型: {stale}"
