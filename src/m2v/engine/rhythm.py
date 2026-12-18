"""主项目校验用的韵律声明口径；停顿整形音频由作品本地运行时负责。"""
from __future__ import annotations

from m2v.core.errors import M2VError

#: 单个停顿允许的目标区间；与作品运行时保持一致。
BOUNDS = {"comma": (0.03, 0.45), "period": (0.03, 0.90), "paragraph": (0.03, 1.40)}
HEAD_PAD_RANGE = (0.0, 0.80)


def configure(declared: dict) -> dict:
    """校验并归一化韵律声明；只保留声明校验，不做音频整形。"""
    if not isinstance(declared, dict):
        raise M2VError("speech 必须是对象")
    unknown = set(declared) - {"headPad", "pause", "rate"}
    if unknown:
        raise M2VError(f"speech 存在未知字段：{'、'.join(sorted(unknown))}")
    result: dict = {}
    if "headPad" in declared:
        result["headPad"] = _seconds(declared["headPad"], "speech.headPad", *HEAD_PAD_RANGE)
    if "pause" in declared:
        pause = declared["pause"]
        if not isinstance(pause, dict) or not pause:
            raise M2VError("speech.pause 必须是非空对象，键取 comma、period、paragraph")
        unknown = set(pause) - set(BOUNDS)
        if unknown:
            raise M2VError(f"speech.pause 存在未知类别：{'、'.join(sorted(unknown))}")
        result["pause"] = {
            kind: _seconds(value, f"speech.pause.{kind}", *BOUNDS[kind])
            for kind, value in pause.items()
        }
    if not result:
        raise M2VError("speech 至少需要声明 headPad 或 pause 之一")
    return result


def _seconds(value: object, field: str, low: float, high: float) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise M2VError(f"{field} 必须是数值秒数")
    if not low <= value <= high:
        raise M2VError(f"{field} 必须在 {low} 至 {high} 秒之间")
    return float(value)
