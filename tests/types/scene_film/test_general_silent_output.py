"""用真实小候选验证零音轨、有声保留与重复交付。"""
import json
import subprocess

import pytest
from imageio_ffmpeg import get_ffmpeg_exe

from film_runtime.types.scene_film import explainer_prepare, explainer_render
from helpers.scene_film import (bind_fixture_implementation, bind_workspace_builder, board,
                                fake_tts, project, scene, write_test_starter)


@pytest.mark.parametrize('props,expected', [
    ({'compiledScenes': [{'narrationSegments': []}]}, False),
    ({'compiledScenes': [{'narrationSegments': [{'text': '声音'}]}]}, True),
    ({'soundtrack': {'music': {'sourceRef': 'bed.wav'}}}, True),
    ({'soundtrack': {'effects': [{'builtin': 'ding'}]}}, True),
    ({'soundtrack': {'effects': []}}, False),
])
def test_declared_sound_controls_delivery(props, expected):
    assert explainer_render._has_audio({'props': props}) is expected


@pytest.mark.slow
@pytest.mark.parametrize('sound', ['none', 'narration'])
def test_real_delivery_streams_and_candidate_reuse(tmp_path, monkeypatch, chromium_ready, sound):
    bind_workspace_builder(monkeypatch)
    from film_runtime.engine import browser
    browser.configure()
    unit = scene(durationFrames=30, narrationSegments=[])
    data = board(fps=30, targetSeconds=1, scenes=[unit])
    if sound == 'narration':
        unit['narrationSegments'] = [{'id': 'a-voice', 'text': '观察结果。'}]
    root, manifest = project(tmp_path, data)
    write_test_starter(root)
    bind_fixture_implementation(root, monkeypatch)
    fake_tts(monkeypatch, seconds=.4)
    prepared = explainer_prepare.prepare(root, manifest)
    jobs = 2 if sound == 'none' else 1
    output = explainer_render.render(root, manifest, jobs=jobs)
    performance = json.loads(output.with_suffix('.performance.json').read_text(encoding='utf-8'))
    assert performance['renderJobs'] == jobs
    assert performance['frames'] == 30
    original = output.read_bytes()
    metadata = subprocess.run([get_ffmpeg_exe(), '-hide_banner', '-i', str(output)],
                              capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
    assert ('Audio:' in metadata) == (sound != 'none')
    assert prepared['durationInFrames'] == 30
    provenance = json.loads(output.with_suffix('.provenance.json').read_text(encoding='utf-8'))
    assert (provenance['audio'].get('mode') == 'none') == (sound == 'none')
    monkeypatch.setattr(explainer_render, '_generate', lambda *_a, **_k: pytest.fail('重复导出不得再生成'))
    assert explainer_render.render(root, manifest).read_bytes() == original
