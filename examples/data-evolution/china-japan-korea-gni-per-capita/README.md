# 中日韩人均国民收入 1980–2025

15 秒横屏数据演化示例。全片 1920×1080、30 fps，共 450 帧，无旁白。三根柱同步比较中国、日本、韩国的人均 GNI，单位为世界银行 Atlas 法计算的现价美元。渲染直接读取[数据快照](scenes/gni-data.json)。

需要 Python 3.11+、uv、Node.js 22.12+、pnpm 10.15.0，以及 PATH 上的 FFmpeg 和 FFprobe。将整个示例复制到任意目录后，在工程内运行：

```powershell
pnpm install --frozen-lockfile --ignore-workspace
uv sync --frozen
pnpm run setup --download --install-browser
pnpm run validate
pnpm run build
pnpm run preview --limit-frames 30
pnpm run render
pnpm run qa
```

setup 按[字体登记](fonts/registry.json)恢复字体，并安装锁定版本的浏览器。字体已在缓存时也可设置 `M2V_FONT_CACHE` 指向该目录。成片写入 `outputs/video.mp4`。

- [研究](RESEARCH.md)与[总设计](DESIGN.md)记录指标口径、取舍和验证。
- [分镜](storyboard.json)和[全片场景](design/scenes/film.md)记录起止停留、共同时间轴和只升不降的纵轴。
- [第三方声明](THIRD_PARTY_NOTICES.md)记录数据、字体和运行依赖。
