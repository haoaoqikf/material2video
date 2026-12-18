"""Pixabay 候选与公开媒体直链共用的传输和下载边界。"""
from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol

from m2v.core.errors import M2VError
from m2v.engine.gallery.pixabay import PixabayProvider

#: 单个素材文件的下载上限：图库返回异常大文件时直接失败，而不是把磁盘写满。
MAX_DOWNLOAD_BYTES = 256 * 1024 * 1024

#: 允许落盘的素材扩展名：画面只解码这几种，其他一律按不可用处理。
VIDEO_SUFFIXES = (".mp4", ".mov", ".m4v", ".webm")
PHOTO_SUFFIXES = (".jpg", ".jpeg", ".png", ".webp")

DEFAULT_TIMEOUT_SECONDS = 30.0

PROVIDER_DEFAULTS = {
    "pixabay": {"apiBase": "https://pixabay.com/api", "apiKeyEnv": "M2V_PIXABAY_API_KEY"},
}


def _safe_url(url: str) -> str:
    """错误信息仅保留端点，避免查询参数中的凭据进入 CLI 日志。"""
    parsed = urllib.parse.urlsplit(url)
    return urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, parsed.path, "", ""))


@dataclass(frozen=True)
class Candidate:
    """一个可下载的候选素材：检索阶段唯一需要留下的东西。"""

    id: str
    kind: str  # "video" 或 "photo"
    width: int
    height: int
    duration_seconds: float | None
    source_url: str
    author: str
    license: str
    download_url: str
    description: str
    suffix: str

    def to_json(self) -> dict[str, Any]:
        return {"id": self.id, "kind": self.kind, "width": self.width, "height": self.height,
                "durationSeconds": self.duration_seconds, "sourceUrl": self.source_url,
                "author": self.author, "license": self.license, "description": self.description,
                "mediaUrl": self.download_url, "sourceType": "stock", "publisher": self.author,
                "usage": {"status": "not-checked"}}


class Transport(Protocol):
    """网络访问接口。生产实现是标准库，测试实现是本地假服务。"""

    def get_json(self, url: str, headers: dict[str, str], timeout_s: float) -> dict[str, Any]: ...

    def download(self, url: str, destination: Path, headers: dict[str, str], timeout_s: float) -> int: ...


class HttpTransport:
    """标准库 HTTP 传输：不引入新的 Python 依赖。"""

    def get_json(self, url: str, headers: dict[str, str], timeout_s: float) -> dict[str, Any]:
        request = urllib.request.Request(url, headers=headers)
        try:
            with urllib.request.urlopen(request, timeout=timeout_s) as response:
                payload = response.read()
        except urllib.error.HTTPError as exc:
            raise M2VError(f"图库接口返回 {exc.code}：{_safe_url(url)}；请检查凭据、请求参数或额度") from None
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            raise M2VError(f"无法访问图库接口：{_safe_url(url)}（{type(exc).__name__}）") from None
        try:
            data = json.loads(payload.decode("utf-8"))
        except (UnicodeError, json.JSONDecodeError):
            raise M2VError(f"图库接口没有返回合法 JSON：{_safe_url(url)}") from None
        if not isinstance(data, dict):
            raise M2VError(f"图库接口返回的不是对象：{_safe_url(url)}")
        return data

    def download(self, url: str, destination: Path, headers: dict[str, str], timeout_s: float) -> int:
        request = urllib.request.Request(url, headers=headers)
        destination.parent.mkdir(parents=True, exist_ok=True)
        written = 0
        try:
            with urllib.request.urlopen(request, timeout=timeout_s) as response, destination.open("wb") as sink:
                while block := response.read(1024 * 1024):
                    written += len(block)
                    if written > MAX_DOWNLOAD_BYTES:
                        raise M2VError(f"素材文件超过 {MAX_DOWNLOAD_BYTES // (1024 * 1024)}MB 上限：{_safe_url(url)}")
                    sink.write(block)
        except urllib.error.HTTPError as exc:
            destination.unlink(missing_ok=True)
            raise M2VError(f"下载素材失败（{exc.code}）：{_safe_url(url)}") from exc
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            destination.unlink(missing_ok=True)
            raise M2VError(f"下载素材失败：{_safe_url(url)}（{exc}）") from exc
        if not written:
            destination.unlink(missing_ok=True)
            raise M2VError(f"下载的素材为空：{_safe_url(url)}")
        return written


def _suffix_of(url: str, allowed: tuple[str, ...], fallback: str) -> str:
    suffix = Path(urllib.parse.urlparse(url).path).suffix.lower()
    return suffix if suffix in allowed else fallback


def _target_height(config: dict[str, Any]) -> int:
    return 1920 if config.get("orientation") in {"portrait", "square"} else 1080


def pick_variant(files: list[dict], config: dict[str, Any], link_key: str) -> dict:
    target = _target_height(config)
    return min(files, key=lambda item: (abs(int(item.get("height") or 0) - target), str(item[link_key])))


def build(config: dict[str, Any], transport: Transport | None = None, *,
          cache_dir: Path | None = None) -> PixabayProvider:
    if config["name"] != "pixabay":
        raise M2VError(f"未知图库：{config['name']}；当前可用：pixabay")
    return PixabayProvider(config, transport, cache_dir=cache_dir)
