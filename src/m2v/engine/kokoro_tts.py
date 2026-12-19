"""Kokoro 音色清单查询：本地模型加载与合成由作品运行时负责。"""
from __future__ import annotations

import json
from pathlib import Path

from m2v.core.errors import M2VError


def voice_names() -> list[dict]:
    """列出中文音色；只读文件，不联网。"""
    path = Path(__file__).with_name("kokoro_voices.json")
    if not path.is_file():
        raise M2VError(f"Kokoro 音色清单缺失：{path}；请恢复开发包数据")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise M2VError(f"Kokoro 音色清单无法读取：{path}：{exc}") from exc
    voices = data.get("voices")
    if not isinstance(voices, list) or not voices:
        raise M2VError(f"Kokoro 音色清单为空或格式不符：{path}")
    return voices
