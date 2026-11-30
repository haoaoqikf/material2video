# 英伟达｜上市以来的营收与市值

从 1999 年 1 月 22 日上市到 2026 年 11 月 27 日收盘，绿色柱显示近四季营收，银线显示收盘市值。两个图共用同一日期轴，各自保留独立纵轴。视野三次从局部拉远至上市以来的全景，片尾四秒停留在最终状态。

独立工程输出 1080 × 1920、30 帧/秒、1,800 帧，共 60 秒，无音轨。画面编排见[总设计](DESIGN.md)和[分镜](storyboard.json)，数据口径及案例来源见[研究记录](RESEARCH.md)。类型默认参考和发布凭据见[参考绑定](design/style-binding.json)及[发布凭据](design/style-release.json)。

## 恢复、预演与导出

可复制本目录到仓库外运行。环境需要 Node.js 22.12 或更新版本、pnpm 10.15.0、uv 和 Python 3.11 或更新版本。

```powershell
pnpm install --frozen-lockfile --ignore-workspace
uv sync --frozen
pnpm run setup --download --install-browser
pnpm run validate
pnpm run build
pnpm run video:prepare
pnpm run preview --start-seconds 11.6 --limit-frames 132 --jobs 1
pnpm run render --jobs 1
pnpm run qa
```

`setup` 恢复[登记字体](fonts/registry.json)和 Playwright Chromium。已有匹配字体时，可将 `M2V_FONT_CACHE` 指向本地缓存，并省略 `--download`。历史数据随源码提供。作品画面由代码和字体绘制，无需另行恢复视频素材、音效或语音模型。

以上预演覆盖第一次从局部拉远至上市全景并回到局部的过程。其余两段可按[复核窗口](design/history-review-windows.json)换算起点和帧数。完整输出在 `outputs/video.mp4`，技术报告在 `outputs/qa.json`。独立复现结果见[验证记录](VERIFICATION.md)。

## 修改入口

- [场景](scenes/keynote-history.tsx)绘制绿柱、银线、读数与轴线。[场景设计](design/scenes/full-history.md)记录画面与复核范围。
- [完整版时间模型](scenes/keynote-history-film.ts)负责日期、视野和三次拉远。
- [渲染数据](scenes/history-film-data.json)使用冻结的本地观测值。运行 `uv run --frozen python scripts/build-history-data.py` 可从作品内的来源快照重建该文件。

原创代码和文档采用 [MIT 许可证](LICENSE)。依赖、字体与数据来源见[第三方声明](THIRD_PARTY_NOTICES.md)。
