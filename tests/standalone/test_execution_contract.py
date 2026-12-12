"""独立工程manifest和本地委托入口的失败边界。"""
import json
from pathlib import Path

import pytest

from film_runtime.core.errors import VideoError
from film_runtime.core.execution import command
from film_runtime.core.project import load_project
from m2v.standalone.scaffold import install_default_style


def write_project(root: Path, **changes):
    root.mkdir(parents=True, exist_ok=True)
    value = {'schemaVersion': 3, 'id': 'unit-video', 'type': 'text-motion',
             'materials': {'storyboard': 'storyboard.json'}}
    value.update(changes)
    (root / 'project.json').write_text(json.dumps(value), encoding='utf-8')
    return value


@pytest.mark.parametrize('version', [1, 2, 3.0, True, '3', None])
def test_old_or_non_integer_project_contract_is_rejected(tmp_path, version):
    write_project(tmp_path, schemaVersion=version)
    with pytest.raises(VideoError, match='schemaVersion'):
        load_project(tmp_path)


def test_independent_project_does_not_need_parent_layout_or_management_protocol(tmp_path):
    root = tmp_path / 'a folder' / 'renamed-project'
    value = write_project(root)
    install_default_style(root, value)
    assert load_project(root) == (root.resolve(), value)
    assert command(root, value) is None
    with pytest.raises(VideoError, match='runtime'):
        command(root, value, required=True)


@pytest.mark.parametrize('entry', ['../external.py', '/external.py', 'scripts/missing.py', 'scripts\\video.py'])
def test_management_protocol_rejects_missing_or_external_entry(tmp_path, entry):
    value = write_project(tmp_path, runtime={'version': 1, 'command': ['python', entry]})
    with pytest.raises(VideoError, match='入口'):
        command(tmp_path, value, required=True)


def test_management_protocol_passes_argv_without_shell_interpretation(tmp_path):
    (tmp_path / 'scripts').mkdir()
    (tmp_path / 'scripts/video.py').write_text('pass', encoding='utf-8')
    args = ['uv', 'run', '--frozen', 'python', 'scripts/video.py']
    value = write_project(tmp_path, runtime={'version': 1, 'command': args})
    assert command(tmp_path, value, required=True) == args
    assert command(tmp_path, value, required=True) is not args


def test_material_reference_cannot_escape_project(tmp_path):
    root = tmp_path / 'project'
    write_project(root, materials={'storyboard': '../outside.json'})
    with pytest.raises(VideoError, match='越过'):
        load_project(root)


@pytest.mark.parametrize('field', ['sources', 'sourceIds'])
def test_retired_storyboard_source_fields_are_rejected(tmp_path, field):
    from film_runtime.types.scene_film import explainer as runtime
    from m2v.cli import main
    from m2v.core.errors import M2VError
    from m2v.standalone import executor
    from m2v.standalone.scaffold import create
    from m2v.types.scene_film import explainer

    root = tmp_path / 'project'
    manifest_path = create(root, 'data-evolution')
    project = json.loads(manifest_path.read_text(encoding='utf-8'))
    board = json.loads((root / project['materials']['storyboard']).read_text(encoding='utf-8'))
    if field == 'sources':
        board['sources'] = {}
    else:
        board['scenes'][0]['content']['sourceIds'] = []

    with pytest.raises(M2VError, match=field):
        explainer.validate(board, root, project)
    with pytest.raises(VideoError, match=field):
        runtime.validate(board, root, project)

    (root / project['materials']['storyboard']).write_text(json.dumps(board), encoding='utf-8')
    with pytest.raises(M2VError, match=field):
        executor.execute(root, project, 'validate')
    assert main(['validate', '--project', str(root)]) == 1
    assert not (root / 'outputs/prepared.json').exists()


@pytest.mark.parametrize('argv', [
    ['uv', 'run', '--project', '../../other-project', '--frozen', 'python', 'scripts/video.py'],
    ['node', '../main-project/run.js', 'scripts/video.py'],
    ['uv', 'run', '--config=../outside.json', 'python', 'scripts/video.py'],
    ['pnpm', '-C../../outside', 'run', 'scripts/video.py'],
    ['npm', '-C../../outside', 'run', 'scripts/video.py'],
    ['node', '-r../../outside.js', 'scripts/video.py'],
    ['pnpm', '-C..', 'run', 'scripts/video.py'],
    ['pnpm', '-C../', 'run', 'scripts/video.py'],
    ['node', '-r..', 'scripts/video.py'],
    ['pnpm', '-C../..', 'run', 'scripts/video.py'],
])
def test_management_protocol_rejects_parent_directory_arguments(tmp_path, argv):
    from m2v.standalone.protocol import command
    from m2v.core.errors import M2VError
    (tmp_path / 'scripts').mkdir()
    (tmp_path / 'scripts/video.py').write_text('', encoding='utf-8')
    project = {'runtime': {'version': 1, 'command': argv}}
    with pytest.raises(M2VError, match='父目录'):
        command(tmp_path, project, required=True)
