# 随附示例

三部作品放在 `examples/<类型>/<作品名>/`。各自拥有 project v3 工程、分镜 v9、运行源码、依赖锁、字体登记与恢复入口。作品专属画面与参数在各自 `scenes/`。生成媒体与 `outputs/` 不入库。图文动效 `text-motion` 仍支持初始化与制作，当前不附带示例。

| 类型 | 示例 |
|---|---|
| 数据演化 `data-evolution` | [中美俄人均GDP](data-evolution/china-us-russia-gdp-per-capita-glass/README.md)（15 秒，横屏三维玻璃柱三国比较）、[nvidia-revenue-market-cap](data-evolution/nvidia-revenue-market-cap/README.md)（60 秒，静音竖屏双图表） |
| 三维空间 `spatial-3d` | [solar-system-journey](spatial-3d/solar-system-journey/README.md)（120秒连续旅程编排） |

先按各示例 README 安装依赖并恢复素材与字体，然后在作品目录直接运行：

```powershell
pnpm install --frozen-lockfile --ignore-workspace
uv sync --frozen
$env:M2V_FONT_CACHE = "<字体缓存目录>"   # 或使用 fonts/.cache / --download
pnpm run setup --download --install-browser
pnpm run validate
pnpm run build
pnpm run preview --limit-frames 30
pnpm run render
```

字体由各作品的 `uv run python fonts/fetch.py` 恢复，已有文件摘要不一致时拒绝覆盖。主项目入口可委托同一本地实现，例如 `uv run m2v render --project examples/spatial-3d/solar-system-journey`。

## 维护示例的运行时

公共实现先改[独立工程模板](../templates/standalone/runtime/python/film_runtime/)。更新某部示例时，逐个比较受影响的同路径文件，再把需要的修复同步到作品副本。模板与示例内容相同的文件可直接同步。已有差异的文件应逐段合并，按实际使用范围重跑该例的检查。每个副本继续携带自己的运行源码、资源恢复入口和依赖锁。

| 示例 | 同步时需核对的差异（忽略换行符） |
|---|---|
| 中美俄人均GDP | 三维玻璃舞台、国旗、数据模型与画面在示例内维护；`core/media_policy.py`、`engine/render_pipeline.py`、`engine/remotion/session.py`、`types/scene_film/article_text.py`、`types/scene_film/explainer.py` 与模板存在本地差异。 |
| 英伟达｜上市以来的营收与市值 | Python 运行时与模板一致。图表、时间模型和数据重建脚本在示例内维护。 |
| 太阳系之旅 | `cli.py`、`core/assets.py`、`core/fonts.py`、`engine/` 下的音频、节奏、字幕和 TTS，以及 `types/scene_film/explainer.py`、`explainer_prepare.py` 带有本地实现差异。该例的旁白路径只携带自身使用的后端，未携带 Kokoro 与 Qwen3-TTS 模块。 |

## 深入研究与试制演练

以下是三部示例在[研究与试制](../.agents/skills/material2video/references/stage-research.md)中的操作演练。具体方法见[标杆选择与深入拆解](../.agents/skills/material2video/references/reference-video-analysis.md)。

| 场景 | 预期操作与可观察结果 |
|---|---|
| 为 `data-evolution/china-us-russia-gdp-per-capita-glass` 调整开场生长与年份推进 | 核对开场 1 秒柱高与读数同步从 0 生长到 1980 实际值、1992 年柱名与国旗同步切换、纵轴只升不降，以及 0.5 秒与 1.0 秒的关键数值 |
| 为 `data-evolution/nvidia-revenue-market-cap` 调整一次拉远 | 核对两个图共享日期轴、当前读数与图形同步、视野拉远后可辨认历史峰谷 |
| 为 `spatial-3d/solar-system-journey` 改空间表现 | 拆解实际参考的尺度、光向、镜头和主体层次，在正式链路验证代表画面及相机过程；准确的模型数据不自动证明美术效果 |

三部示例保留研究、总设计与每场文档。使用示例重新制作时，按[现行审核策略](../.agents/skills/material2video/references/review-contract.md)执行关键帧、适用关键样片、技术 QA 与总代理整片复核。历史报告按原版本保留。


## 异步绘制最小示例

原生异步 Canvas 接口的[最小夹具](../tests/fixtures/code-scenes/async-bitmap.tsx)通过同一构建与采集入口验证 `waitForFrame` 的完成边界。调用与限制见[运行契约](../.agents/skills/material2video/references/code-scene-runtime.md#异步绘制完成边界)。
