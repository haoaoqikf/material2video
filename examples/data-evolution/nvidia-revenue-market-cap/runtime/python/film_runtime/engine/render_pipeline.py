"""SceneFilm 渲染前核对和性能报告。"""
from __future__ import annotations

from pathlib import Path
from typing import Callable

from film_runtime.core.errors import VideoError
from film_runtime.engine import perf, remotion


def metadata_confirm(
    expected: tuple[int, int, int, int],
    out: Path,
    *,
    crf: int,
    preset: str,
    frames: int,
    start_frame: int,
    label: str = "composition",
) -> Callable[[remotion.CompositionMetadata], dict]:
    """渲染前的元数据核对：画面声明的 fps/宽/高/帧数必须与材料一致。"""

    def confirm(metadata: remotion.CompositionMetadata) -> dict:
        actual = (metadata.fps, metadata.width, metadata.height, metadata.duration_in_frames)
        if actual != expected:
            raise VideoError(f"{label} 元数据不匹配：期望 {expected}，实际 {actual}")
        return {"out": str(out), "crf": crf, "preset": preset,
                "frames": f"{start_frame}-{start_frame + frames - 1}", "scale": 1,
                "concurrency": 1, "progressTotal": frames}

    return confirm


def write_report(
    destination: Path,
    *,
    entry: str,
    storyboard: Path,
    frames: int,
    fps: int,
    width: int,
    height: int,
    timings: perf.StageTimings,
    total_seconds: float,
    outcome: remotion.BundleOutcome,
    extra: dict | None = None,
) -> dict:
    """写性能报告：缓存状态与 `extra` 由调用方给出，其余字段口径一致。"""
    report = perf.build_report(
        entry=entry, output=destination, storyboard=storyboard, frames=frames, fps=fps,
        width=width, height=height, concurrency=1, timings=timings, total_seconds=total_seconds,
        cache={"status": outcome.cache_status, "key": outcome.cache_key, "detail": outcome.cache_detail},
        extra=extra)
    perf.write_report(perf.report_path_for(destination), report)
    return report
