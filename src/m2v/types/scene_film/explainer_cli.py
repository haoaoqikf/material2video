"""文章专属输入审查、状态与关键帧操作；制作统一走 m2v。"""
from __future__ import annotations
import argparse
import json
import sys
from pathlib import Path
from m2v.core.errors import M2VError
from m2v.core.project import load_project
from . import explainer, explainer_review


def main(argv=None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    if argv and argv[0] == "assets":
        from . import media_assets
        return media_assets.main(argv[1:])
    parser = argparse.ArgumentParser(prog="m2v author")
    parser.add_argument("command", choices=("input-review", "status", "keyframes"))
    parser.add_argument("--storyboard")
    parser.add_argument("--content-root")
    args = parser.parse_args(argv)
    if not args.storyboard:
        parser.error("需要 --storyboard")
    location = Path(args.storyboard).resolve()
    root = location.parent
    try:
        project = None
        if (root / "project.json").is_file():
            root, project = load_project(root)
        else:
            # 无 project.json 的兼容入口：以分镜所在目录为作品根，材料名固定为 storyboard.json。
            project = {"materials": {"storyboard": location.name}}
        board = explainer.load(root, project)
        if not explainer.topic_input(board):
            explainer.source_file(root, project)
        if args.command == "input-review":
            print(f"请阅读源文并填写讲解语义审查：{explainer_review.create_input(root, project)}")
            return 0
        from m2v.cli import main as unified
        if args.command == "keyframes":
            from m2v.standalone import executor
            from m2v.engine.lookdev import keyframes
            prepared = executor.current(root, project)
            print(json.dumps(keyframes(root, project, prepared), ensure_ascii=False))
            return 0
        command = args.command
        return unified([command, "--project", str(root)])
    except (M2VError, OSError, ValueError, KeyError, TypeError) as exc:
        print(f"m2v author: {exc}", file=sys.stderr)
        return 2
