"""参考音轨提取：把用户明确指定复用的本地视频音频落到作品目录并留证。

参考视频默认只用于分析；这是唯一受控的音频复用入口。命令直接读取一个本地视频文件，
不接受链接、参考目录或平台专用源，也不修改源视频：先提取为临时 PCM，再在作品
``assets/audio/`` 中以成对的 WAV 与 provenance 发布。输出为 PCM 16-bit / 48 kHz /
保留源声道，便于用标准库精确计算采样数与 60 fps 分析帧数。
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
import wave
from datetime import datetime
from pathlib import Path

from imageio_ffmpeg import get_ffmpeg_exe

from m2v.core import security
from m2v.core.errors import M2VError
from m2v.core.project import _write_json, load_project
from m2v.core.video_config import project_fps

FPS = 60
SAMPLE_RATE = 48000
MAX_SAMPLE_RATE_SECONDS = 600
MAX_FRAMES = FPS * MAX_SAMPLE_RATE_SECONDS
_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
_RESERVED = {"CON", "PRN", "AUX", "NUL",
             *(f"COM{i}" for i in range(1, 10)), *(f"LPT{i}" for i in range(1, 10))}
_LICENSE = "未取得书面许可；用户明确指定复用，不构成许可"
_THIRD_PARTY = "参考音频可能包含第三方音乐或声音，权利状态未知"
_VIDEO_STREAM = re.compile(r"Stream #0:\d+[^:\n]*:\s*Video:")
_AUDIO_STREAM = re.compile(r"Stream #0:\d+[^:\n]*:\s*Audio:")
_URL = re.compile(r"^[A-Za-z][A-Za-z0-9+.-]*://")


def _digest(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def _source_fingerprint(path: Path) -> tuple[str, int]:
    """一次流式读取同时得到 SHA-256 与字节数，保证二者来自同一份内容。"""
    digest = hashlib.sha256()
    size = 0
    try:
        with path.open("rb") as stream:
            for block in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(block)
                size += len(block)
    except FileNotFoundError as exc:
        raise M2VError(f"参考视频缺失：{path}") from exc
    except OSError as exc:
        raise M2VError(f"无法读取参考视频：{path}（{exc}）") from exc
    if size <= 0:
        raise M2VError(f"参考视频为空：{path}")
    return digest.hexdigest(), size


def _now() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")


def validate_name(value: str) -> str:
    """名称只用于文件名；拒绝路径、保留名、目标后缀与越界字符。"""
    if not isinstance(value, str) or not _NAME.fullmatch(value):
        raise M2VError("音轨名称只能包含字母、数字与 ._-，且必须以字母或数字开头")
    if value.endswith("."):
        raise M2VError("音轨名称不能以点结尾")
    if value.upper().split(".")[0] in _RESERVED:
        raise M2VError(f"音轨名称不能使用 Windows 保留名：{value}")
    lowered = value.lower()
    if lowered.endswith(".wav") or lowered.endswith(".provenance.json"):
        raise M2VError("音轨名称不要包含扩展名；命令会自动写入 .wav 与 .provenance.json")
    return value


def _probe_video(video: Path) -> None:
    """确认输入确实是包含音频流的视频文件；只读流信息，不写文件。"""
    try:
        result = subprocess.run(
            [get_ffmpeg_exe(), "-hide_banner", "-i", str(video)],
            capture_output=True, timeout=60,
        )
    except subprocess.TimeoutExpired as exc:
        raise M2VError(f"读取参考视频信息超时：{video}") from exc
    except OSError as exc:
        raise M2VError(f"无法读取参考视频：{video}（{exc}）") from exc
    detail = result.stderr.decode("utf-8", "replace")
    if not _VIDEO_STREAM.search(detail):
        raise M2VError(f"参考文件不是视频：{video}")
    if not _AUDIO_STREAM.search(detail):
        raise M2VError(f"参考视频没有可用的音频流，无法复用音频：{video}")


def _ffmpeg(args: list[str], *, timeout: int = 300) -> subprocess.CompletedProcess:
    try:
        return subprocess.run([get_ffmpeg_exe(), "-y", "-v", "error", *args],
                              capture_output=True, timeout=timeout)
    except subprocess.TimeoutExpired as exc:
        raise M2VError("音轨提取超时（300 秒）") from exc
    except OSError as exc:
        raise M2VError(f"无法启动音轨提取：{exc}") from exc


def _ffmpeg_version() -> str:
    try:
        result = subprocess.run([get_ffmpeg_exe(), "-version"], capture_output=True, timeout=30)
        line = result.stdout.decode("utf-8", "replace").splitlines()
        return line[0].strip() if line else "unknown"
    except (OSError, subprocess.TimeoutExpired):
        return "unknown"


def _extract(video: Path, target: Path) -> None:
    result = _ffmpeg(["-i", str(video), "-map", "0:a:0", "-vn",
                      "-c:a", "pcm_s16le", "-ar", str(SAMPLE_RATE),
                      "-f", "wav", str(target)])
    if result.returncode:
        detail = result.stderr.decode("utf-8", "replace").strip()
        if "matches no streams" in detail or "does not contain any stream" in detail:
            raise M2VError(f"参考视频没有可用的音频流，无法复用音频：{video}")
        raise M2VError("音轨提取失败：" + (detail[-1200:] or "ffmpeg 未返回错误信息"))


def frames_at_60fps(samples: int, sample_rate: int = SAMPLE_RATE) -> int:
    """按 60 fps 向上取整；不截断尾部，最多多出 1 帧静音。"""
    return (samples * FPS + sample_rate - 1) // sample_rate


def _audio_info(path: Path) -> dict:
    try:
        with wave.open(str(path), "rb") as stream:
            channels, width, rate = stream.getnchannels(), stream.getsampwidth(), stream.getframerate()
            samples = stream.getnframes()
    except (wave.Error, OSError, EOFError) as exc:
        raise M2VError(f"提取结果不是可读的 PCM WAV：{exc}") from exc
    if width != 2 or rate != SAMPLE_RATE or channels < 1 or samples <= 0:
        raise M2VError(f"提取结果参数异常：{rate} Hz / {channels} 声道 / {width * 8} bit / {samples} 采样")
    frames = frames_at_60fps(samples, rate)
    if frames > MAX_FRAMES:
        raise M2VError(f"参考音轨对应 {frames} 帧，超过 {MAX_FRAMES} 帧（{MAX_SAMPLE_RATE_SECONDS} 秒）上限")
    return {
        "samples": samples,
        "sampleRate": rate,
        "channels": channels,
        "bitsPerSample": width * 8,
        "codec": "pcm_s16le",
        "durationSeconds": round(samples / rate, 6),
        "framesAt60fps": frames,
        "frameRounding": "ceil",
        "bytes": path.stat().st_size,
        "sha256": _digest(path),
    }


def _soundtrack(source_ref: str) -> dict:
    return {"music": {"sourceRef": source_ref, "gainDb": 0, "loop": False,
                      "fadeInMs": 0, "fadeOutMs": 0}}


def _provenance(video: Path, video_sha256: str, video_bytes: int, audio: dict, *,
                target_ref: str, project: dict, statement: str) -> dict:
    target_name = Path(target_ref).name
    return {
        "schemaVersion": 1,
        "generatedBy": "m2v ref audio",
        "reference": {
            "fileName": video.name,
            "videoPath": str(video),
            "path": str(video),
            "videoSha256": video_sha256,
            "videoBytes": video_bytes,
        },
        "audio": {"path": target_ref, "fileName": target_name, **audio},
        "extraction": {
            "tool": "ffmpeg",
            "ffmpegVersion": _ffmpeg_version(),
            "audioStreamIndex": 0,
            "sampleRate": SAMPLE_RATE,
            "bitsPerSample": 16,
            "codec": "pcm_s16le",
            "channels": "source",
            "maxDurationSeconds": MAX_SAMPLE_RATE_SECONDS,
            "extractedAt": _now(),
        },
        "authorization": {
            "userAuthorized": True,
            "statement": statement,
            "scope": "仅用于本作品",
            "licenseStatus": _LICENSE,
            "thirdPartyRisk": _THIRD_PARTY,
            "attribution": f"本地参考视频 {video.name}（用户明确指定复用）",
        },
        "usage": {"projectId": project.get("id"), "soundtrack": _soundtrack(target_ref)},
    }


def _matching_provenance(provenance: Path, target: Path, video_sha256: str,
                         video_bytes: int) -> dict | None:
    """目标已存在时只在视频、音频摘要与字节数全部一致时允许复用。"""
    if not target.is_file() or not provenance.is_file():
        return None
    try:
        saved = json.loads(provenance.read_text(encoding="utf-8"))
        info = _audio_info(target)
    except (OSError, UnicodeError, json.JSONDecodeError, M2VError):
        return None
    if not isinstance(saved, dict):
        return None
    reference = saved.get("reference") or {}
    audio = saved.get("audio") or {}
    if (not isinstance(reference, dict) or not isinstance(audio, dict)
            or reference.get("videoSha256") != video_sha256
            or reference.get("videoBytes") != video_bytes
            or audio.get("sha256") != info["sha256"]
            or audio.get("bytes") != info["bytes"]):
        return None
    return saved


def _publish_pair(audio_dir: Path, target: Path, provenance: Path,
                  staged_wav: Path, payload: dict) -> None:
    """把 WAV 与 provenance 作为一对发布；失败时恢复旧文件并清理暂存物。"""
    existed = audio_dir.exists()
    audio_dir.mkdir(parents=True, exist_ok=True)
    staging = Path(tempfile.mkdtemp(prefix=".ref-audio-", dir=audio_dir))
    try:
        new_wav = staging / "new.wav"
        new_json = staging / "new.json"
        shutil.copyfile(staged_wav, new_wav)
        _write_json(new_json, payload)
        backups: dict[Path, Path | None] = {}
        for path in (target, provenance):
            if path.exists():
                backup = staging / ("old-" + path.name)
                shutil.copyfile(path, backup)
                backups[path] = backup
            else:
                backups[path] = None
        published: list[Path] = []
        try:
            # 旁车先发布，WAV 最后替换；任一步失败都恢复旧的一对。
            security.deliver(new_json, provenance)
            published.append(provenance)
            security.deliver(new_wav, target)
            published.append(target)
            actual = _audio_info(target)
            saved = json.loads(provenance.read_text(encoding="utf-8"))
            if (actual["sha256"] != payload["audio"]["sha256"]
                    or actual["bytes"] != payload["audio"]["bytes"]
                    or saved.get("audio", {}).get("sha256") != actual["sha256"]):
                raise M2VError("音轨写入后摘要不一致，请重试")
        except Exception:
            for path in reversed(published):
                backup = backups.get(path)
                if backup is None:
                    path.unlink(missing_ok=True)
                else:
                    security.deliver(backup, path)
            if not existed:
                try:
                    audio_dir.rmdir()
                except OSError:
                    pass
            raise
    finally:
        shutil.rmtree(staging, ignore_errors=True)


def extract_audio(video: str | Path, project_dir: str | Path, *, statement: str,
                  name: str | None = None, force: bool = False) -> dict:
    """提取本地参考视频音轨；返回 CLI 可直接打印的结果。"""
    if not isinstance(statement, str) or not statement.strip():
        raise M2VError("复用参考音轨必须提供用户授权说明（--user-authorized）")
    if isinstance(video, str) and _URL.match(video.strip()):
        raise M2VError(f"参考音轨只接受本地视频文件，不接受链接：{video}")
    source = Path(video).expanduser()
    if source.is_dir():
        raise M2VError(f"参考音轨只接受本地视频文件，不接受参考目录：{source}")
    if not source.is_file():
        raise M2VError(f"参考视频缺失：{source}")
    video_path = source.resolve()
    root, project = load_project(project_dir)

    video_sha256, video_bytes = _source_fingerprint(video_path)
    _probe_video(video_path)
    name = validate_name(name or f"ref-{video_sha256[:12]}")

    audio_dir = root / "assets/audio"
    target = audio_dir / f"{name}.wav"
    provenance = audio_dir / f"{name}.provenance.json"
    target_ref = target.relative_to(root).as_posix()
    provenance_ref = provenance.relative_to(root).as_posix()

    has_existing = target.exists() or provenance.exists()
    if has_existing and not force:
        saved = _matching_provenance(provenance, target, video_sha256, video_bytes)
        if saved is None:
            raise M2VError("目标音轨已存在且与当前来源或摘要不一致；确认替换请加 --force")
        info = _audio_info(target)
        return _result(video_path, root, project, name, target_ref, provenance_ref,
                       video_sha256, video_bytes, info, statement, reused=True)

    with tempfile.TemporaryDirectory(prefix="m2v-ref-audio-") as temporary:
        staged_wav = Path(temporary) / "audio.wav"
        _extract(video_path, staged_wav)
        info = _audio_info(staged_wav)
        after_sha256, after_bytes = _source_fingerprint(video_path)
        if (after_sha256, after_bytes) != (video_sha256, video_bytes):
            raise M2VError(f"参考视频在提取期间变化或缺失：{video_path}")
        payload = _provenance(video_path, video_sha256, video_bytes, info,
                              target_ref=target_ref, project=project, statement=statement.strip())
        _publish_pair(audio_dir, target, provenance, staged_wav, payload)

    info = _audio_info(target)
    if info["sha256"] != payload["audio"]["sha256"]:
        raise M2VError("音轨写入后摘要不一致，请重试")
    return _result(video_path, root, project, name, target_ref, provenance_ref,
                   video_sha256, video_bytes, info, statement, reused=False)


def _result(video: Path, root: Path, project: dict, name: str, target_ref: str,
            provenance_ref: str, video_sha256: str, video_bytes: int, info: dict,
            statement: str, *, reused: bool) -> dict:
    fps = project_fps(root, project, allow_missing_storyboard=True)
    total_frames = (info["samples"] * fps + info["sampleRate"] - 1) // info["sampleRate"]
    return {
        "project": str(root),
        "projectId": project.get("id"),
        "name": name,
        "reused": reused,
        "audio": target_ref,
        "provenance": provenance_ref,
        "source": {
            "fileName": video.name,
            "path": str(video),
            "videoSha256": video_sha256,
            "videoBytes": video_bytes,
        },
        "audioInfo": info,
        "timeline": {
            "fps": fps,
            "totalFrames": total_frames,
            "rounding": "ceil",
            "tailSilenceMaxMs": round(1000 / fps, 1),
            "formula": "全部 cut 时 sum(durationFrames) = totalFrames；使用 fade/crossfade 时另加 transitionFrames 之和",
        },
        "soundtrack": _soundtrack(target_ref),
        "authorization": {
            "statement": statement.strip(),
            "licenseStatus": _LICENSE,
            "thirdPartyRisk": _THIRD_PARTY,
            "attribution": f"本地参考视频 {video.name}（用户明确指定复用）",
        },
    }
