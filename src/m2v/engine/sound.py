"""主项目校验用的声音素材摘要；解码、混音与合成由作品本地运行时负责。"""
from __future__ import annotations

import hashlib
from pathlib import Path

SAMPLE_RATE = 24000


def asset_digest(path: Path) -> str:
    """声音素材可能很长，摘要同样按块读取，不将文件整体装入内存。"""
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        while block := stream.read(1024 * 1024):
            digest.update(block)
    return digest.hexdigest()
