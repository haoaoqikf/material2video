"""文章输入审查：只读取 article.md，拒绝旧采用稿和退役候选稿命令。"""
from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

from m2v.cli import main
from m2v.core.project import create_project, load_project


ROOT = Path(__file__).resolve().parents[3]


def _run(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run([sys.executable, "-m", "m2v.cli", "author", *args], cwd=ROOT,
                          text=True, capture_output=True, check=False,
                          encoding="utf-8", errors="replace", env={**os.environ, "PYTHONPATH": str(ROOT / "src")})


def _project(tmp_path: Path) -> Path:
    root = tmp_path / "workspace" / "videos" / "text-motion" / "demo"
    create_project(root, "text-motion", {"storyboard": "storyboard.json"})
    board = json.loads((root / "storyboard.json").read_text(encoding="utf-8"))
    board.update(version=9, schemaVersion=9, fps=30, width=1920, height=1080, title="测试",
                 input={"kind": "article"}, targetSeconds=60)
    board["scenes"] = [{
        "id": "opening", "template": "code",
        "content": {"title": "观点", "entry": "scenes/opening.tsx"},
        "narrationSegments": [{"id": "line", "text": "旁白。"}],
    }]
    (root / "storyboard.json").write_text(json.dumps(board, ensure_ascii=False), encoding="utf-8")
    return root


def test_input_review_uses_article_md_and_rejects_removed_candidates(tmp_path: Path) -> None:
    article_dir = _project(tmp_path)
    original = article_dir / "article.md"
    original_text = "原文观点。" * 100
    original.write_text(original_text, encoding="utf-8")
    args = ("--storyboard", str(article_dir / "storyboard.json"))

    result = _run("input-review", *args)
    assert result.returncode == 0, result.stderr
    record_path = article_dir / "outputs" / "input-review.json"
    record = json.loads(record_path.read_text(encoding="utf-8"))
    assert record["schemaVersion"] == 5
    assert record["status"] == "pending"
    assert record["source"]["path"] == "article.md"
    assert record["charCount"] > 0

    candidate_file = tmp_path / "candidate.md"
    candidate_file.write_text("候选观点" * 35, encoding="utf-8")
    for command, extra in (("candidate", ("--text-file", str(candidate_file))), ("adopt-candidate", ())):
        result = _run(command, *args, *extra)
        assert result.returncode == 2
        assert "invalid choice" in result.stderr
    assert not (article_dir / "article.candidate.md").exists()
    assert not (article_dir / "article.accepted.md").exists()
    assert not (article_dir / "outputs" / "candidate.json").exists()
    assert original.read_text(encoding="utf-8") == original_text


def test_existing_accepted_copy_fails_before_review_or_delegation(tmp_path: Path, capsys) -> None:
    article_dir = _project(tmp_path)
    (article_dir / "article.md").write_text("当前原文。", encoding="utf-8")
    accepted = article_dir / "article.accepted.md"
    accepted.write_text("旧采用稿。", encoding="utf-8")
    original = accepted.read_bytes()
    result = _run("input-review", "--storyboard", str(article_dir / "storyboard.json"))
    assert result.returncode == 2
    assert "article.accepted.md" in result.stderr
    assert not (article_dir / "outputs" / "input-review.json").exists()
    assert accepted.read_bytes() == original
    # 管理端在委托作品运行时之前就拒绝，不生成新的准备记录或改写稿件。
    assert main(["prepare", "--project", str(article_dir)]) == 1
    assert "article.accepted.md" in capsys.readouterr().err
    assert not (article_dir / "outputs" / "prepared.json").exists()
    assert accepted.read_bytes() == original


def test_blank_or_missing_article_cannot_start_review(tmp_path: Path) -> None:
    article_dir = _project(tmp_path)
    original = article_dir / "article.md"
    original.write_text(" \n，。\n", encoding="utf-8")
    args = ("--storyboard", str(article_dir / "storyboard.json"))
    result = _run("input-review", *args)
    assert result.returncode == 2
    assert "缺少非空源文" in result.stderr
    assert not (article_dir / "outputs" / "input-review.json").exists()
    original.unlink()
    result = _run("input-review", *args)
    assert result.returncode == 2
    assert "缺少非空源文" in result.stderr


def test_topic_input_does_not_require_article(tmp_path: Path) -> None:
    article_dir = _project(tmp_path)
    board = json.loads((article_dir / "storyboard.json").read_text(encoding="utf-8"))
    board["input"] = {"kind": "topic", "topic": "主题讲解"}
    for scene in board["scenes"]:
        scene["keywords"] = ["主题"]
    (article_dir / "storyboard.json").write_text(json.dumps(board, ensure_ascii=False), encoding="utf-8")
    (article_dir / "article.md").unlink(missing_ok=True)
    result = _run("status", "--storyboard", str(article_dir / "storyboard.json"))
    assert result.returncode == 0, result.stderr
    assert json.loads(result.stdout)["type"] == "text-motion"
    assert load_project(article_dir)[1]["type"] == "text-motion"
