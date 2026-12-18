"""幕内事件的声明校验；事件时间线解析与混音由作品本地运行时负责。"""
from __future__ import annotations

from m2v.core.errors import M2VError
from m2v.core.validate import integer, obj, text

MAX_EVENTS = 1024


def validate(scene: dict, duration: int | None = None) -> dict[str, int]:
    path = f"scene[{scene['id']}].events"
    events = scene.get("events", [])
    if not isinstance(events, list) or len(events) > MAX_EVENTS:
        raise M2VError(f"{path} 必须为最多 {MAX_EVENTS} 项的数组")
    frames = {}
    for event in events:
        obj(event, path, {"id", "frame"})
        identity = text(event.get("id"), path + ".id")
        frame = integer(event.get("frame"), 0, 36000, path + ".frame")
        if identity in frames:
            raise M2VError(f"{path} 重复事件 ID：{identity}")
        if duration is not None and frame >= duration:
            raise M2VError(f"{path}.{identity} 帧 {frame} 超出本幕时长 {duration}")
        frames[identity] = frame
    return frames


def validate_reference(effect: dict, event_frames: dict[str, int]) -> None:
    if "eventId" not in effect:
        return
    identity = text(effect["eventId"], "effect.eventId")
    if identity not in event_frames:
        raise M2VError(f"音效引用未知 eventId：{identity}")
    if "segmentId" in effect or "offsetMs" in effect:
        raise M2VError("eventId 不可与 segmentId/offsetMs 同时声明")
