# 太阳系之旅：两分钟连续旅程

本工程使用 project v4、准备记录 v4 和分镜 v9，画面、旁白与音效由本地场景、运行时和登记资源生成；不使用默认风格参考或绑定文件，实际采用的参考及用途见[研究记录](RESEARCH.md)。

1920×1080、60 fps，当前编排为7200帧／120秒，单幕连续经过十五站。保留地月、土星和奥尔特云三个重点：地月关系、固定环带的视角揭示、外层结构与回望太阳。较174.55秒基线缩短54.55秒（31.25%），通过精简旁白和差异化行程预算完成。

2026 年 11 月 11 日的两分钟版及其 QA/复核是上一代历史，旧媒体和旧 QA 不作为本轮通过依据。2026 年 12 月 23 日进行深空纪录片式重制：拉开独立天体与镜头机位，静止时每站只让一个系统成为主角，移除常驻标题/进度条，重做地月与巨行星照明、土星环面揭示、外层稀疏点群、片尾回望和开场/站名/尾句排版；新增镜头与材质全部在本示例内，未修改共享运行时。[验证记录](VERIFICATION.md)记录本轮范围与限制。

**当前状态（2026-12-24）：最终重制候选通过当前验收并替换成片。**`outputs/video.mp4`为1920×1080、60fps、7200帧／120秒，SHA-256 `45c420eb9262119663618b515eaac0031375860aca0b6dbbc0e06177235855c8`；`m2v status`显示`production.complete=true`、`stage=delivered`，技术QA、整片抽帧复核、三个必审窗口、同轮目标对照关键帧均通过，当前必改已关闭。独立复查确认水星→金星→地球依次单主体、地月材质/暮带/题注成立，土星环与木星云带可辨且无大范围环外尘晕或字幕压环，外层与手机宽度必要文字可读。内部比合同更严的逐帧像素诊断仍有少量短暂边界余弧记录，独立评审未将可辨小余迹判作第二主体或阻断，不能将本说明解释为全量单元测试全绿。历史失败原件保留，详见[验证记录](VERIFICATION.md)。

源文见[article.md](article.md)，可编辑材料见[storyboard.json](storyboard.json)，研究见[RESEARCH.md](RESEARCH.md)，全片与场景设计见[DESIGN.md](DESIGN.md)，来源及发布署名见[SOURCES.md](SOURCES.md)。大小和距离分别压缩，位置并非实时，奥尔特云为推测性结构；声音为艺术设计。

## 独立重建

在本作品目录执行，作品拥有自己的运行时、依赖锁、字体和资源恢复入口：

```powershell
pnpm install --frozen-lockfile --ignore-workspace
uv sync --frozen
pnpm run setup --download --install-browser
uv run --frozen python assets/fetch.py
pnpm run validate
pnpm run build
New-Item -ItemType Directory -Force outputs | Out-Null
Copy-Item -LiteralPath design/article-review.json -Destination outputs/input-review.json
pnpm run video:prepare
pnpm run render
pnpm run qa
```

媒体和字体二进制不入库。`assets/fetch.py`按[贴图配方](assets/recipe.json)恢复媒体，并调用声音生成器`--restore`按[固定声音配方](assets/sound/recipe.json)补全缺失项；声音恢复遇到已有摘要漂移时明确失败，不覆盖声音文件或接受新摘要；贴图仍按固定配方及摘要恢复，不接受新摘要。声音只检查可执行`uv run --frozen python assets/sound/generate.py --check`。字体按`fonts/registry.json`恢复，缺失时明确失败；环境细节见[独立基础模板](../../../templates/standalone/README.md)。

## 修改行程与声音

[journey-plan.json](scenes/journey-plan.json)是十五站旁白、实测帧数、目标时点和各段预算的单一编排来源。修改旁白时，先核定完整新文本并按配音契约重新判断音色，更新`project.json`的选择摘要；将新文本同步到`storyboard.json`同ID的`narrationSegments[].text`，同时复核该段claims，不改其他扩展字段。分镜文本是需要显式同步的执行副本：生成器不会自动覆盖旧文本，漏同步会明确失败。随后在作品目录执行：

```powershell
uv run --frozen python scripts/measure-narration.py
node scripts/generate-paths.mjs --merge
node scripts/check-motion.mjs
uv run --frozen python assets/sound/generate.py
pnpm run video:prepare
```

普通声音生成命令属于作者重新登记，会写出音轨及新配方；固定版本恢复必须使用`--restore`或`assets/fetch.py`。量测脚本实际合成并记录十五段旁白，不代写音色选择理由。生成器校验文本、音色、语速与语音参数，过期或超预算时失败；`--merge`保留claims和扩展材料，文本不一致时拒绝静默替换。无`--merge`时只在outputs写提案。

相机按绝对帧求值。逐帧诊断检查有限数值、穿模余量、转向、加速度和主体尺度，`observation=not-evaluated`表示技术量测。用 `m2v sample capture` 按正式分镜采集完整动作窗口，设计与评审范围见场景文档。

## 管理入口与验收

在仓库根也可委托同一作品运行时：

```powershell
uv run m2v prepare --project examples/spatial-3d/solar-system-journey
uv run m2v render --project examples/spatial-3d/solar-system-journey
uv run m2v qa --project examples/spatial-3d/solar-system-journey
uv run m2v status --project examples/spatial-3d/solar-system-journey --history --json
```

文中独立终审为历史证据。重新验收按[现行审核策略](../../../.agents/skills/material2video/references/review-contract.md)执行。生成媒体、网页采集和评审包位于本作品outputs，不入库。旧 MP4 和原溯源旁车曾丢失，随后按当时材料重建并登记。旧版清单、原字节材料副本及重建基线已清理，历史验证记录继续保留。

## 站点与实现

太阳、水星、金星、地球、月球、火星、谷神星、木星、土星、天王星、海王星、冥王星、柯伊伯带、日球层顶、奥尔特云。各站旁白ID为`<body>-line`，身份与顺序保留在行程和分镜中。

画面由本作品`scenes/`中的Three.js／React Three Fiber／Drei场景绘制。名称与核心结论保留，重复信息板及整排列站导航已精简；`BODIES`中的`kind`与`distance`保留对象资料，当前不渲染。配乐与少量音效为原创合成CC0，音乐重点窗口由当前分镜派生。

当前舞台改用作品自己的 `scenes/components/cinema-post.tsx`：HDR HalfFloat、4×多重采样、AgX色调映射、克制Bloom和暗角；`look.exposure`/镜头`exposure`通过 `toneMappingExposure` 实际写入，画布内置色调映射关闭以避免二次转换。共享 `PostFX` 未被修改。新星场、外层结构和材质也只在作品内；地球与木星的着色增强叠在既有登记贴图上，不是新增高分辨率地图。

本轮没有新增外部资产：既有 Earth/Jupiter/Saturn/Ceres/Pluto 等登记纹理可恢复，曾探测的额外公开高分辨率站点超时。木星/金星的云纹是球面噪声调制，岩质天体的颗粒/对比也只是着色与光照调整；不能把现有成片认作全套8K/实测重绘。相机、镜头、纹理和材质的设计与限制见[设计](DESIGN.md)，素材恢复与许可见[来源](SOURCES.md)。

## 许可证

本示例的原创代码、文档和文稿采用 [MIT 许可证](LICENSE)。第三方纹理、档案及另行许可的原创图像和声音见[第三方声明](THIRD_PARTY_NOTICES.md)。
