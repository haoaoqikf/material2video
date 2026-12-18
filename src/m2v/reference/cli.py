"""``m2v ref`` 的薄命令层：解析已由 ``m2v.cli`` 完成，这里只执行并打印。"""
from __future__ import annotations

import json

from m2v.core.errors import M2VError
from m2v.reference.audio import extract_audio


def _audio(args) -> int:
    if not args.project:
        raise M2VError("ref audio 需要 --project <作品目录>")
    if not args.user_authorized:
        raise M2VError('复用参考音轨必须提供 --user-authorized "<用户授权说明>"')
    result = extract_audio(args.target, args.project, statement=args.user_authorized,
                           name=args.name, force=args.force)
    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    info, timeline = result["audioInfo"], result["timeline"]
    state = "已存在且摘要一致，复用" if result["reused"] else "已提取"
    print(f"{state}：{result['audio']}")
    print(f"  时长 {info['durationSeconds']:.3f} 秒；{info['sampleRate']} Hz；"
          f"{info['channels']} 声道；{info['bitsPerSample']}-bit")
    print(f"  {timeline['fps']} fps 总帧数：{timeline['totalFrames']}"
          f"（向上取整，尾部最多补 {timeline['tailSilenceMaxMs']} ms 静音）")
    print(f"来源：本地视频 {result['source']['fileName']}")
    print(f"视频摘要：{result['source']['videoSha256']}（{result['source']['videoBytes']} 字节）")
    print(f"授权：{result['authorization']['statement']}")
    print(f"许可：{result['authorization']['licenseStatus']}")
    print("可直接粘贴：")
    print(json.dumps({"soundtrack": result["soundtrack"]}, ensure_ascii=False, indent=2))
    print(f"全部 cut：sum(durationFrames) = {timeline['totalFrames']}；"
          f"使用 fade/crossfade：另加 transitionFrames 之和。")
    print("音轨摘要已进入准备输入；如准备记录早于本次提取，请重新 prepare。")
    return 0


def main(args) -> int:
    if args.workflow != "audio":
        raise M2VError("m2v ref 仅支持 ref audio")
    return _audio(args)
