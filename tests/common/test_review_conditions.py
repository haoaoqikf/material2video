"""目标对照以可观察条件和实际声明的媒体为准。"""
import json

import pytest

from common.test_media_reviews import report, request, work
from m2v.core.delivery import digest, outputs
from m2v.core.errors import M2VError
from m2v.production import ledger, reviews, targets
from m2v.production.storage import read, receipt, write


@pytest.mark.parametrize("omit", ["conditions.json", "target-0000.png", "candidate"])
def test_comparison_requires_declared_inputs(work, omit):
    root, project = work
    req = dict(request(), references=["trial.png"], conditions=["手机尺寸能看清主句"])
    blind = reviews.package(root, project, req)
    first = reviews.import_report(root, project, report(work, blind))
    compare = reviews.compare(root, project, first["id"])
    if omit == "candidate":
        omit = read(compare / "manifest.json")["items"][0]["sequence"][0]["displayPaths"][-1]
    data = report(work, compare)
    result = read(data)
    record = outputs(root) / result["invocation"]["path"]
    invocation = read(record)
    invocation["inputPaths"] = [p for p in invocation["inputPaths"] if not p.endswith(omit)]
    write(record, invocation)
    result["invocation"]["sha256"] = digest(record)
    write(data, result)
    with pytest.raises(M2VError, match="insufficient"):
        reviews.import_report(root, project, data)


def test_missing_conditions_cannot_authorize_pass(work):
    root, project = work
    blind = reviews.package(root, project, request())
    first = reviews.import_report(root, project, report(work, blind))
    compare = reviews.compare(root, project, first["id"])
    with pytest.raises(M2VError, match="insufficient"):
        reviews.import_report(root, project, report(work, compare))
    assert reviews.import_report(root, project, report(work, compare, verdict="insufficient"))["adoption"] == "reject"


def test_retarget_without_reference_keeps_failure_open(work):
    root, project = work
    blind = reviews.package(root, project, dict(request(), conditions=["底部显示单位"]))
    failed = reviews.import_report(root, project, report(work, blind, verdict="fail"))
    pack = reviews.package(root, project, dict(request(), conditions=["单位紧邻日期"]))
    change = dict(version=1, source="user", instruction="单位移到日期旁", reportIds=[failed["id"]],
                  packPath=(pack / "manifest.json").relative_to(outputs(root)).as_posix(),
                  packSha256=digest(pack / "manifest.json"))
    assert targets.register(root, project, change)["issuesClosed"] is False


def test_old_style_package_cannot_authorize_current_review(work):
    root, project = work
    blind = reviews.package(root, project, request())
    first = reviews.import_report(root, project, report(work, blind))
    compare = reviews.compare(root, project, first["id"])
    private_path = ledger.directory(root) / "packages" / f"{compare.name}.json"
    private = read(private_path)
    private["binding"]["style"] = {"references": {}}
    write(private_path, private)
    ledger_path = ledger.directory(root) / "history.jsonl"
    events = [json.loads(line) for line in ledger_path.read_text(encoding="utf-8").splitlines()]
    package = next(event for event in events
                   if event["type"] == "package" and event["data"]["reviewId"] == compare.name)
    package["data"]["receipt"] = receipt(outputs(root), private_path)
    ledger_path.write_text("\n".join(json.dumps(event, ensure_ascii=False) for event in events) + "\n",
                           encoding="utf-8")
    with pytest.raises(M2VError, match="旧风格评审包"):
        reviews.import_report(root, project, report(work, compare))
