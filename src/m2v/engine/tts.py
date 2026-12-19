"""音色查询：主项目只保留列音色能力，语音合成与缓存由作品本地运行时负责。"""
from __future__ import annotations

import edge_tts


async def list_voices() -> dict[str, list[dict]]:
    """按区域列出可用音色；仅用于诊断与选择，不参与渲染。"""
    voices = await edge_tts.list_voices()
    grouped: dict[str, list[dict]] = {}
    for voice in voices:
        grouped.setdefault(voice.get("Locale", "unknown"), []).append(voice)
    return grouped
