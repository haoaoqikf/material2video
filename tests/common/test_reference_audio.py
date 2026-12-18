"""参考音轨提取：本地视频输入、授权、摘要留证、帧率、覆盖保护与失败清理。"""
from __future__ import annotations

import hashlib
import json
import subprocess
import wave
from pathlib import Path

import pytest
from imageio_ffmpeg import get_ffmpeg_exe

from m2v.cli import main
from m2v.core.errors import M2VError
from m2v.core.project import create_project
from m2v.reference import audio

pytestmark = pytest.mark.media


def _sha(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def _ffmpeg(*args: str) -> None:
    result = subprocess.run([get_ffmpeg_exe(), "-y", "-v", "error", *args],
                            capture_output=True, timeout=120)
    if result.returncode:
        raise AssertionError(result.stderr.decode("utf-8", "replace"))


def make_video(path: Path, *, with_audio: bool = True, seconds: float = 1.2) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    args = ["-f", "lavfi", "-i", f"color=c=black:s=320x240:d={seconds}"]
    if with_audio:
        args += ["-f", "lavfi", "-i", f"sine=frequency=440:duration={seconds}", "-shortest",
                 "-c:v", "mpeg4", "-c:a", "aac", "-ac", "2"]
    else:
        args += ["-c:v", "mpeg4", "-an"]
    _ffmpeg(*args, "-pix_fmt", "yuv420p", str(path))
    return path


def make_audio_only(path: Path, seconds: float = 0.5) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    _ffmpeg("-f", "lavfi", "-i", f"sine=frequency=440:duration={seconds}",
            "-c:a", "pcm_s16le", str(path))
    return path


def make_project(root: Path, *, fps: int = 30, video_type: str = "text-motion") -> Path:
    project = root / "project"
    create_project(project, video_type, {"storyboard": "storyboard.json"}, output={"fps": fps})
    project_file, board_file = project / "project.json", project / "storyboard.json"
    manifest = json.loads(project_file.read_text(encoding="utf-8"))
    manifest["output"]["fps"] = fps
    project_file.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    board = json.loads(board_file.read_text(encoding="utf-8"))
    board["fps"] = fps
    board_file.write_text(json.dumps(board, ensure_ascii=False, indent=2), encoding="utf-8")
    return project


def test_extract_writes_audio_and_provenance(tmp_path):
    video = make_video(tmp_path / "reference.mp4")
    project = make_project(tmp_path)
    result = audio.extract_audio(video, project, statement="用户明确要求复用该视频音频")
    target = project / result["audio"]
    provenance = project / result["provenance"]
    assert result["name"] == f"ref-{_sha(video)[:12]}"
    assert target.is_file() and provenance.is_file()
    with wave.open(str(target), "rb") as stream:
        assert (stream.getframerate(), stream.getnchannels(), stream.getsampwidth()) == (48000, 2, 2)
        samples = stream.getnframes()
    assert result["audioInfo"]["samples"] == samples
    assert result["timeline"]["fps"] == 30
    assert result["timeline"]["totalFrames"] == (samples * 30 + 47999) // 48000
    assert result["audioInfo"]["framesAt60fps"] == audio.frames_at_60fps(samples)
    assert result["timeline"]["rounding"] == "ceil"
    assert result["soundtrack"]["music"] == {
        "sourceRef": result["audio"], "gainDb": 0, "loop": False, "fadeInMs": 0, "fadeOutMs": 0}
    saved = json.loads(provenance.read_text(encoding="utf-8"))
    assert saved["reference"]["fileName"] == video.name
    assert saved["reference"]["videoSha256"] == _sha(video)
    assert saved["reference"]["videoBytes"] == video.stat().st_size
    assert saved["audio"]["sha256"] == _sha(target)
    assert saved["audio"]["bytes"] == target.stat().st_size
    assert saved["audio"]["framesAt60fps"] == audio.frames_at_60fps(samples)
    assert saved["extraction"]["tool"] == "ffmpeg"
    assert saved["extraction"]["ffmpegVersion"]
    assert saved["extraction"]["sampleRate"] == 48000
    assert saved["extraction"]["bitsPerSample"] == 16
    assert saved["authorization"]["statement"] == "用户明确要求复用该视频音频"
    assert "不构成许可" in saved["authorization"]["licenseStatus"]
    assert saved["usage"]["projectId"] == json.loads((project / "project.json").read_text(encoding="utf-8"))["id"]
    assert saved["usage"]["soundtrack"]["music"]["sourceRef"] == result["audio"]
    assert "awemeId" not in saved["reference"] and "author" not in saved["reference"]
    assert _sha(video) == saved["reference"]["videoSha256"]


@pytest.mark.parametrize("fps", [30, 60])
def test_timeline_follows_project_fps_while_analysis_frames_stay_60(tmp_path, fps):
    video = make_video(tmp_path / "reference.mp4")
    project = make_project(tmp_path, fps=fps)
    result = audio.extract_audio(video, project, statement="授权")
    samples = result["audioInfo"]["samples"]
    assert result["timeline"]["fps"] == fps
    assert result["timeline"]["totalFrames"] == (samples * fps + 47999) // 48000
    saved = json.loads((project / result["provenance"]).read_text(encoding="utf-8"))
    assert saved["audio"]["framesAt60fps"] == (samples * 60 + 47999) // 48000


def test_second_run_reuses_identical_audio(tmp_path):
    video = make_video(tmp_path / "reference.mp4")
    project = make_project(tmp_path)
    first = audio.extract_audio(video, project, statement="授权")
    before = (project / first["audio"]).stat().st_mtime_ns
    second = audio.extract_audio(video, project, statement="授权")
    assert second["reused"] is True
    assert (project / first["audio"]).stat().st_mtime_ns == before
    assert second["audioInfo"]["sha256"] == first["audioInfo"]["sha256"]


def test_statement_is_required(tmp_path):
    video = make_video(tmp_path / "reference.mp4")
    project = make_project(tmp_path)
    with pytest.raises(M2VError, match="授权"):
        audio.extract_audio(video, project, statement="   ")
    assert not (project / "assets/audio").exists()


def test_cli_requires_project_statement_and_rejects_old_entries(tmp_path, capsys):
    video = make_video(tmp_path / "reference.mp4")
    project = make_project(tmp_path)
    assert main(["ref", "audio", str(video), "--user-authorized", "授权"]) == 1
    assert not (project / "assets/audio").exists()
    assert main(["ref", "audio", str(video), "--project", str(project)]) == 1
    assert not (project / "assets/audio").exists()
    for command in (["ref", "fetch", str(video)], ["ref", "verify", str(video)]):
        with pytest.raises(SystemExit):
            main(command)
        assert "invalid choice" in capsys.readouterr().err
    with pytest.raises(SystemExit):
        main(["ref", "audio", str(video), "--project", str(project),
              "--user-authorized", "授权", "--output", str(tmp_path / "out")])
    assert not (project / "assets/audio").exists()
    assert main(["ref", "audio", str(video), "--project", str(project),
                 "--user-authorized", "授权"]) == 0
    capsys.readouterr()
    assert main(["ref", "audio", str(video), "--project", str(project),
                 "--user-authorized", "授权", "--json"]) == 0
    payload = json.loads(capsys.readouterr().out)
    assert payload["reused"] is True and payload["audio"].startswith("assets/audio/ref-")


def test_rejects_link_directory_and_missing_source(tmp_path):
    project = make_project(tmp_path)
    with pytest.raises(M2VError, match="本地视频"):
        audio.extract_audio("https://example.com/video.mp4", project, statement="授权")
    directory = tmp_path / "reference-dir"
    directory.mkdir()
    with pytest.raises(M2VError, match="本地视频"):
        audio.extract_audio(directory, project, statement="授权")
    with pytest.raises(M2VError, match="缺失"):
        audio.extract_audio(tmp_path / "missing.mp4", project, statement="授权")
    assert not (project / "assets/audio").exists()


def test_source_change_during_extraction_is_rejected_and_leaves_nothing(tmp_path, monkeypatch):
    video = make_video(tmp_path / "reference.mp4")
    project = make_project(tmp_path)
    original = audio._extract

    def mutate(source, target):
        original(source, target)
        video.write_bytes(video.read_bytes() + b"changed")

    monkeypatch.setattr(audio, "_extract", mutate)
    with pytest.raises(M2VError, match="变化"):
        audio.extract_audio(video, project, statement="授权")
    assert not (project / "assets/audio").exists()


def test_existing_target_requires_force_and_replaces_pair(tmp_path):
    video = make_video(tmp_path / "reference.mp4")
    project = make_project(tmp_path)
    first = audio.extract_audio(video, project, statement="授权")
    target = project / first["audio"]
    provenance = project / first["provenance"]
    target.write_bytes(b"broken")
    with pytest.raises(M2VError, match="不一致"):
        audio.extract_audio(video, project, statement="授权")
    assert target.read_bytes() == b"broken"
    replaced = audio.extract_audio(video, project, statement="授权", force=True)
    assert replaced["reused"] is False
    assert target.stat().st_size == replaced["audioInfo"]["bytes"]
    saved = json.loads(provenance.read_text(encoding="utf-8"))
    assert saved["audio"]["sha256"] == _sha(target)
    # 只有来源记录残留而 WAV 缺失时也不能静默覆盖。
    target.unlink()
    with pytest.raises(M2VError, match="不一致"):
        audio.extract_audio(video, project, statement="授权")
    assert audio.extract_audio(video, project, statement="授权", force=True)["reused"] is False


@pytest.mark.parametrize("name", ["../escape", "a/b", "..", "CON", "x.wav", "x.provenance.json", "", "中文", "a.", "x.WAV"])
def test_invalid_names_are_rejected(name):
    with pytest.raises(M2VError):
        audio.validate_name(name)


def test_frames_round_up():
    assert audio.frames_at_60fps(48000) == 60
    assert audio.frames_at_60fps(48001) == 61
    assert audio.frames_at_60fps(48000 * 600) == 36000
    assert audio.frames_at_60fps(48000 * 601) > 36000


def test_video_without_audio_fails_and_leaves_nothing(tmp_path):
    video = make_video(tmp_path / "silent.mp4", with_audio=False)
    project = make_project(tmp_path)
    with pytest.raises(M2VError, match="音频流"):
        audio.extract_audio(video, project, statement="授权")
    assert not (project / "assets/audio").exists()


def test_audio_only_or_non_video_input_is_rejected(tmp_path):
    project = make_project(tmp_path)
    audio_file = make_audio_only(tmp_path / "voice.wav")
    with pytest.raises(M2VError, match="不是视频"):
        audio.extract_audio(audio_file, project, statement="授权")
    text_file = tmp_path / "note.txt"
    text_file.write_text("not a video", encoding="utf-8")
    with pytest.raises(M2VError, match="不是视频"):
        audio.extract_audio(text_file, project, statement="授权")
    assert not (project / "assets/audio").exists()


def test_failed_extraction_leaves_no_partial_files(tmp_path, monkeypatch):
    video = make_video(tmp_path / "reference.mp4")
    project = make_project(tmp_path)

    def fail(source, target):
        target.write_bytes(b"partial")
        raise M2VError("提取失败：模拟")

    monkeypatch.setattr(audio, "_extract", fail)
    with pytest.raises(M2VError, match="提取失败"):
        audio.extract_audio(video, project, statement="授权")
    assert not (project / "assets/audio").exists()


def test_publish_failure_restores_previous_pair(tmp_path, monkeypatch):
    video = make_video(tmp_path / "reference.mp4")
    project = make_project(tmp_path)
    first = audio.extract_audio(video, project, statement="授权")
    target = project / first["audio"]
    provenance = project / first["provenance"]
    old_audio, old_record = target.read_bytes(), provenance.read_bytes()
    video2 = make_video(tmp_path / "reference2.mp4", seconds=0.8)
    original_deliver = audio.security.deliver
    calls = {"count": 0}

    def deliver(source, destination):
        calls["count"] += 1
        if calls["count"] == 2:
            raise OSError("模拟磁盘写入失败")
        return original_deliver(source, destination)

    monkeypatch.setattr(audio.security, "deliver", deliver)
    with pytest.raises(OSError, match="模拟磁盘写入失败"):
        audio.extract_audio(video2, project, statement="授权", name=first["name"], force=True)
    assert target.read_bytes() == old_audio
    assert provenance.read_bytes() == old_record


def test_soundtrack_snippet_passes_storyboard_validation(tmp_path):
    video = make_video(tmp_path / "reference.mp4")
    project = make_project(tmp_path)
    result = audio.extract_audio(video, project, statement="授权")
    from film_runtime.core.errors import VideoError
    from film_runtime.types.scene_film import explainer

    data = {
        "version": 9, "schemaVersion": 9, "fps": 30, "width": 1920, "height": 1080,
        "title": "音轨片段校验", "input": {"kind": "topic", "topic": "音轨片段校验"},
        "targetSeconds": 1, "soundtrack": result["soundtrack"],
        "scenes": [{
            "id": "a", "template": "code", "keywords": ["音轨"], "durationFrames": 30,
            "transition": "cut", "narrationSegments": [],
            "content": {"title": "音轨片段校验", "entry": "scenes/opening.tsx"},
        }],
    }
    try:
        explainer.validate(data, project)
    except VideoError as exc:  # pragma: no cover - 失败路径由断言给出可读错误
        raise AssertionError(str(exc)) from exc
