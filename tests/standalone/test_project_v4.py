"""独立与主项目入口共同拒绝旧材料。"""
import pytest

from film_runtime.core import project as standalone
from film_runtime.core.errors import VideoError
from m2v.core import project as manager
from m2v.core.errors import M2VError
from m2v.standalone.scaffold import create
from m2v.type_system.catalog import catalog


@pytest.mark.parametrize("kind", catalog().names())
def test_standalone_needs_no_published_style(tmp_path, kind):
    create(tmp_path, kind)
    assert manager.load_project(tmp_path)[1] == standalone.load_project(tmp_path)[1]
    for name in ("style-binding.json", "style-release.json"):
        path = tmp_path / "design" / name
        path.parent.mkdir(exist_ok=True)
        assert not path.exists()
        path.write_text("{}", encoding="utf-8")
        for api, error in ((manager, M2VError), (standalone, VideoError)):
            with pytest.raises(error, match="style"):
                api.load_project(tmp_path)
        path.unlink()
