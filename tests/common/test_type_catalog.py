"""三类目录与初始化模板的单一来源。"""
from __future__ import annotations

import json

import pytest

from m2v.cli import main
from m2v.core.errors import M2VError
from m2v.type_system import catalog as directory


def test_types_lists_catalog_entries_and_has_no_category(capsys):
    entries = directory.catalog().entries()
    assert main(["types"]) == 0
    assert json.loads(capsys.readouterr().out) == [
        {"type": entry.name, "description": entry.description}
        for entry in sorted(entries, key=lambda entry: entry.name)
    ]
    assert all(entry.workspace_parts() == (entry.name,) for entry in entries)
    assert all(entry.material_map() == {"storyboard": "storyboard.json"} for entry in entries)


def test_catalog_rejects_category_old_schema_and_wrong_count(tmp_path):
    raw = json.loads(directory.CATALOG_PATH.read_text(encoding="utf-8"))
    path = tmp_path / "catalog.json"
    def check(change, message):
        value = json.loads(json.dumps(raw))
        change(value)
        path.write_text(json.dumps(value), encoding="utf-8")
        with pytest.raises(M2VError, match=message):
            directory.load(path)
    check(lambda value: value.update(categories=[]), "只允许")
    check(lambda value: value["types"][0].update(category="old"), "类别")
    check(lambda value: value["types"][0].update(defaultStyle={}), "已移除")
    check(lambda value: value.update(schemaVersion=4), "schemaVersion")
    check(lambda value: value["types"].pop(), "三类")
