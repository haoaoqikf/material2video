"""Qwen3-TTS 克隆音色登记查询；模型加载、合成与对齐由作品本地运行时负责。"""
from __future__ import annotations

import json
import re
from pathlib import Path

from m2v.core.errors import M2VError

REPO_ID = "Qwen/Qwen3-TTS-12Hz-0.6B-Base"
REVISION = "7ee3cf0b7e7be29c5d8de06cd552b78263f01ece"
ALIGNER_REVISION = "536b0662742c02347bc0e980a01041f333bce120"
VOICE_PATTERN = re.compile(r"^clone_[a-z0-9][a-z0-9-]*$")
_REGISTRY_REL = Path("qwen3-tts") / "registry.json"


def _registry_path(models_dir: Path) -> Path:
    return models_dir / _REGISTRY_REL


def _check_entry(entry: dict) -> None:
    if not isinstance(entry, dict):
        raise M2VError("Qwen3-TTS 模型登记条目必须是对象")
    for key in ("role", "file", "bytes", "sha256", "provider", "repo", "revision"):
        if key not in entry:
            raise M2VError(f"Qwen3-TTS 模型登记缺少字段 {key}：{entry.get('file')!r}")
    name = entry["file"]
    if (not isinstance(name, str) or not name or Path(name).is_absolute()
            or ".." in Path(name).parts or "\\" in name):
        raise M2VError(f"Qwen3-TTS 模型登记路径非法：{name!r}")
    if (not isinstance(entry["sha256"], str) or len(entry["sha256"]) != 64
            or any(c not in "0123456789abcdef" for c in entry["sha256"])):
        raise M2VError(f"Qwen3-TTS 模型登记 sha256 非法：{name}")
    if not isinstance(entry["bytes"], int) or entry["bytes"] <= 0:
        raise M2VError(f"Qwen3-TTS 模型登记 bytes 非法：{name}")


def _check_voice_entry(voice: dict) -> None:
    if not isinstance(voice, dict) or not VOICE_PATTERN.fullmatch(str(voice.get("voice", ""))):
        raise M2VError("Qwen3-TTS 音色档案必须使用 clone_<slug> 形式")
    for key in ("refAudio", "refText", "language", "sha256", "bytes", "authorization"):
        if key not in voice:
            raise M2VError(f"Qwen3-TTS 音色档案缺少字段 {key}：{voice.get('voice')!r}")
    name = voice["refAudio"]
    if (not isinstance(name, str) or not name or Path(name).is_absolute()
            or ".." in Path(name).parts or "\\" in name):
        raise M2VError(f"Qwen3-TTS 参考音频路径非法：{name!r}")
    if not isinstance(voice["refText"], str) or not voice["refText"].strip():
        raise M2VError(f"Qwen3-TTS 参考文本为空：{voice.get('voice')!r}")
    auth = voice["authorization"]
    if not isinstance(auth, dict) or not auth.get("userAuthorized") or not str(auth.get("statement", "")).strip():
        raise M2VError(
            f"Qwen3-TTS 音色 {voice.get('voice')!r} 缺少用户明确要求复用参考音色的说明；"
            "参考音色必须留证，不能只凭默认配置启用")


def _load_registry(models_dir: Path) -> dict:
    path = _registry_path(models_dir)
    if not path.is_file():
        raise M2VError(
            f"缺少 Qwen3-TTS 模型登记：{path}；"
            "请在作品内运行 python models/qwen3-tts/fetch.py --download --voice <音色>")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise M2VError(f"Qwen3-TTS 模型登记无法读取：{path}：{exc}") from exc
    if (data.get("schemaVersion") != 1 or data.get("backend") != "qwen3-tts"
            or not isinstance(data.get("files"), list)
            or not isinstance(data.get("voices"), list)
            or not isinstance(data.get("modelDir"), str)
            or not isinstance(data.get("alignerDir"), str)):
        raise M2VError(f"Qwen3-TTS 模型登记格式不符：{path}")
    license_path = (path.parent / str(data.get("license", ""))).resolve()
    if not license_path.is_relative_to(path.parent.resolve()) or not license_path.is_file():
        raise M2VError(f"Qwen3-TTS 模型许可文件缺失或越界：{data.get('license')!r}")
    for entry in data["files"]:
        _check_entry(entry)
    for voice in data["voices"]:
        _check_voice_entry(voice)
    return data


def voice_names(models_dir: Path) -> list[dict]:
    """列出作品内登记的克隆音色；只读文件，不联网。"""
    registry = _load_registry(models_dir)
    return [
        {
            "voice": entry["voice"],
            "gender": entry.get("gender", ""),
            "categories": ["local", "voice-clone"],
            "personalities": [],
            "source": (entry.get("source") or {}).get("platform", ""),
        }
        for entry in registry["voices"]
    ]
