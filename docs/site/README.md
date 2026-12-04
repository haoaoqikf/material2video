# 作品集

[首页](index.html)展示三部示例。页面直接由静态服务器托管，加载本地样式和媒体。源码、教程和架构链接返回 GitHub 仓库。

从仓库根目录启动静态服务器，再打开 `http://127.0.0.1:8000/`。

```text
python -m http.server 8000 --bind 127.0.0.1 --directory docs/site
```

## 重新生成展示资源

需要 Python 3.11 或更新版本、Pillow、PATH 上带有 `libx264` 的 `ffmpeg` 和 `ffprobe`。本次使用 FFmpeg 9.0.2 和 Pillow 13.0.0。命令从仓库根目录运行。字体已恢复时可省略第一条。

```text
uv run python fonts/fetch.py
python -m pip install "Pillow==13.0.0"
python scripts/build-site-assets.py
```

[生成脚本](../../scripts/build-site-assets.py)读取《太阳系之旅》的 `outputs/video.mp4`，从成片抽取海报和 9 秒无声片段。时点及选用理由见脚本内的 `WORKS`。缺少源文件时，脚本会列出缺项。两部数据演化作品页提供可编辑材料和本地导出说明。 [中日韩人均国民收入](../../examples/data-evolution/china-japan-korea-gni-per-capita/README.md) · [英伟达营收与市值](../../examples/data-evolution/nvidia-revenue-market-cap/README.md)。

脚本将展示海报和短片写入 `docs/site/assets/`，使用仓库登记的 Noto Sans SC 字体将社交预览写入 `outputs/social-preview.png`。重新执行会覆盖同名资源并打印体积。成片和局部预演留在各作品的 `outputs/`。

## GitHub Pages

在 GitHub 仓库的 Settings → Pages 中选择 GitHub Actions。合并到 `main` 时，`docs/site/` 或 [Pages 工作流](../../.github/workflows/pages.yml)有变动便会自动部署。也可以在 Actions 中选择 `main` 手动运行。部署后打开[公开作品集](https://haoaoqikf.github.io/material2video/)，检查首页、三个作品页及太阳系示例的静音片段。
