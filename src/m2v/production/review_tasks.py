"""自动派生评审机械材料；不生成观察、真实调用或通过资格。"""
from __future__ import annotations

from pathlib import Path

from m2v.core.delivery import outputs
from . import ledger
from .model import VERSION
from .storage import local, read, receipt, write


def guidance(purpose: str, *, formal: bool) -> str:
    shared = (
        "每项和整体必须明确通过或不通过：仅pass可adopt，fail/insufficient必须reject。"
        "仅在可观察要求所需的证据缺失时记 insufficient，说明缺少什么。"
        "失败说明具体位置或帧窗、显示条件、实际现象、受影响目标和阻断影响。"
        "通过说明已兑现的具体效果。不用总分、排名或投票抵消失败。"
        "抽象审美偏好仅作创作背景，不要求评价，也不作为判定或补证依据。\n"
    )
    if purpose == "process":
        return shared + (
            "先记录观众实际能追踪的对象、变化与因果，以及结果何时可读。"
            "检查完整动作、身份连续、节奏、衔接、声画配合及适用的空间关系和异常闪变。"
            "有字幕时核对与口播同步、停留、换句节奏、切镜及运动中的遮挡和深浅对比；说明证据覆盖。"
            "作者解释不能补足实际过程。\n"
        )
    stage = (
        "正式关键帧核对当前实际合成，覆盖代表状态和高风险状态。\n"
        if formal else
        "试制关键帧核对当前实绘，记录必要信息、可辨主体与关键关系。\n"
    )
    return shared + stage + (
        "先看完整画面，记录第一眼可辨的主体、读到的关系或数字。"
        "在各登记尺寸核对主体轮廓、信息层级、关键关系、必要文字、读数及标签。"
        "裁切、错误遮挡、读数与对象错配等具体问题按实际影响判断。"
        "有需要时用局部裁图定位现象，以完整画面确认影响。"
        "两种尺寸的相应效果成立时，小屏减弱的非必要抽象细节（如纹理、折射或层缝）随通过记录。"
        "有字幕时观察合成画面中的字号、断行、层级、安全区、明暗对比及手机尺寸可读性。\n"
    )


def create_task(root: Path, package: Path) -> Path:
    """模板留在隔离包外，避免把未完成记录混入不可变观察证据。"""
    pack = read(package / "manifest.json")
    relative = f"production/{ledger.cycle(root)['cycleId']}/review-tasks/{pack['reviewId']}"
    target = local(outputs(root), relative + '/report-template.json', exists=False).parent
    report = {
        "version": VERSION, "round": pack["round"], "reviewType": pack["reviewType"],
        "packPath": (package / "manifest.json").relative_to(outputs(root)).as_posix(),
        "packSha256": receipt(outputs(root), package / "manifest.json")["sha256"],
        "reviewerId": "", "isolation": "independent-subagent", "focus": "comprehensive",
        "verdict": "insufficient", "adoption": "reject", "observations": "",
        "coverage": [{"id": item["id"], "window": item["window"],
                      "status": "insufficient", "adoption": "reject", "observations": "",
                      "limitations": [], "assessment": {
                          key: {"status": "insufficient", "observations": ""}
                          for key in ("understanding", "presentation", "representativeness")}}
                     for item in pack["items"]],
        "invocation": {"path": "", "sha256": ""},
    }
    if pack["reviewType"] == "consistency":
        report["blindId"] = pack["blindId"]
    write(target / "report-template.json", report)
    write(target / "invocation-template.json", {
        "id": "", "reviewerId": "", "freshContext": True,
        "startedAt": "", "completedAt": "", "inputPaths": [],
        "readReportIds": [pack["blindId"]] if pack["reviewType"] == "consistency" else [],
    })
    (target / "task.md").write_text(
        f"# 独立评审任务\n\n用途：{pack['purpose']}；类型：{pack['reviewType']}。\n\n"
        f"只读包：{report['packPath']}。只读取清单登记证据和 questions.md；"
        "不得读取作者源码、设计理由、研究报告或其他轮次结论。"
        "同轮对照仅可读取本评审者自身绑定盲报告。\n\n"
        "复制 report-template.json 填写实际观察，不修改模板或包。"
        "调用记录必须填写真实独立调用的身份、时间、读取文件和报告；"
        "startedAt 是开始读取本包的时间，必须带时区且不早于清单的 createdAt，"
        "早于包创建会被导入拒绝。"
        "inputPaths 以 outputs 为根，只列实际读取的包内登记文件和 manifest.json。"
        "任务和模板属于记录辅助材料，自己的盲审报告 ID 单列在 readReportIds。"
        "空白模板不是真实调用。写出调用后计算摘要填入报告 invocation。\n",
        encoding="utf-8",
    )
    return target
