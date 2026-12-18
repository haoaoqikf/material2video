"""候选身份与交付记录读取；生成、验收与发布由作品本地运行时负责。"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

from .errors import M2VError
from .fingerprints import fingerprint


def digest(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def outputs(root: Path) -> Path:
    # 示例与正式作品的产物都归属作品目录本身；示例源与产物仍由忽略规则分开。
    return root / "outputs"


def read_record(directory: Path) -> dict:
    try:
        value = json.loads((directory / "delivery.json").read_text(encoding="utf-8"))
        return value if isinstance(value, dict) else {}
    except (OSError, ValueError):
        return {}


def candidate(root: Path, prepared: dict) -> dict:
    record = read_record(outputs(root))
    if record.get("preparedFingerprint") != prepared["preparedFingerprint"]:
        raise M2VError("缺少当前完整候选；请执行 m2v render")
    try:
        from m2v.standalone.executor import local_artifact
        path = local_artifact(root, record.get('path'))
        valid = path.is_file() and digest(path) == record.get("sha256")
    except (OSError, TypeError):
        valid = False
    if not valid:
        raise M2VError("候选文件缺失或摘要变化；请执行 m2v render")
    parameters = record.get('parameters')
    if not isinstance(parameters, dict):
        raise M2VError('候选渲染参数结构损坏；请重新render')
    expected = binding(root, prepared, parameters)
    if (any(record.get(k) != v for k, v in expected.items())
            or fingerprint(expected) != record.get('key')):
        raise M2VError("候选实现或渲染参数已变化；请执行 m2v render")
    # 持久凭据保持相对路径；仅当前调用的返回值解析为实际作品位置。
    return {**record, 'path': str(path)}


def binding(root: Path, prepared: dict, parameters: dict) -> dict:
    """只绑定作品自己的实现；主项目检查器升级不改变媒体输入身份。"""
    if any(not isinstance(prepared.get('inputs', {}).get(k), str) for k in ('implementation', 'renderer')):
        raise M2VError('准备记录缺少本地实现绑定；请重新prepare')
    return {"preparedFingerprint": prepared["preparedFingerprint"], "parameters": parameters,
            "type": prepared.get("type"), "frames": prepared["durationInFrames"],
            "width": prepared["width"], "height": prepared["height"], "fps": prepared["fps"],
            "implementation": prepared['inputs']['implementation'],
            "renderer": prepared['inputs']['renderer']}
