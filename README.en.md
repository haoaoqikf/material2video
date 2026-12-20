<h1 align="center">Material2Video</h1>

<p align="center"><strong>Turn articles, data, and media into editable short videos</strong></p>
<p align="center">Plan the story in a storyboard and draw each scene with code. Every project has its own source, assets, and dependencies for standalone export.</p>

<p align="center">
  <a href="https://haoaoqikf.github.io/material2video/"><strong>Watch the examples</strong></a> ·
  <a href="#make-your-first-video"><strong>Quickstart</strong></a> ·
  <a href="docs/agent-quickstart.md">Build with an AI assistant</a> ·
  <a href="README.md">中文</a>
</p>

| Spatial 3D | Data evolution |
| :---: | :---: |
| [![Saturn's golden rings opening into view][solar-frame]][video-solar-system-journey] | 1980–2025 on a shared timeline · 15 seconds, landscape |
| **[Solar System Journey][video-solar-system-journey]** · [Source][solar-source] | **[GDP per Capita in China, the US, and Russia][gdp-source]** |

Select the Saturn cover to watch a nine-second silent clip. Explore the [portrait-format NVIDIA example][work-nvidia-revenue-market-cap] to see revenue and market cap on a shared timeline.

All three examples include storyboards, scene source, and local export steps. [Example projects and reproduction guide](examples/README.md)

If these examples help you, consider giving the repository a [⭐ Star][repository].

## Make your first video

[Make a three-second title video](README.md#三分钟做出第一条视频) with the tested PowerShell and Bash walkthrough. It includes dependency versions, required fonts, and Windows 11 timings.

You can also [give your coding assistant a ten-second portrait video task](docs/agent-quickstart.md).

## How it works

Start with articles, data, and media. The storyboard sets scene timing and points to the scene source.
That code controls layout, camera, lighting, and motion. Capture records the rendered visuals frame by frame.
The project’s `SceneFilm` composition assembles the clips, transitions, and subtitles before audio mixing and export.
Each project runs with its own source, dependency locks, and asset recovery scripts.
[Architecture and module responsibilities](ARCHITECTURE.md)

## Current capabilities

Three video types share a standalone project foundation and four visual design principles: minimal structure, rich materials, spatial depth, and light and motion. The type determines the professional focus. Projects use project manifest v4, prepared record v4, and storyboard v9, with no default style references or binding files. Each project adopts the components and media it needs.

- `text-motion` generates text and graphics in code for typography and motion.
- `data-evolution` visualizes changes in structured data.
- `spatial-3d` renders 3D models and spaces.

Create visuals in code or edit recorded media, researching references only when they help the current goal. Map routes and situational storytelling are available as techniques.
External media can come from local files, public direct links, or Pixabay search, then enter a project through `m2v author assets import` and ledger checks; reference audio can be extracted from a local video with provenance.
Data evolution scenes can import local data snapshots and draw them over time.
Projects support clip previews and full exports, synthesized narration, project-local sound recipes, and bilingual subtitles with an adaptive halo.

## Documentation

The [technical reference index](docs/reference/README.md) groups the detailed guides by topic.

- [Project model and storyboard](docs/reference/project-model.md) covers versions, source references, dependency locks, and asset recovery.
- [Voice and subtitles](docs/reference/voice-and-subtitles.md) covers voice backends, reference voices, bilingual subtitles, and adaptive halos.
- [Native web samples and media review](docs/reference/sample-and-review.md) covers capture, preview, review, and delivery.
- [Materials, attribution, and project storage](docs/reference/materials.md) covers sourcing records, adoption policy, caches, and paths.

The [production skill](.agents/skills/material2video/SKILL.md) describes the production stages and their requirements.
See the [OpenSpec specifications](openspec/specs/) for current behavior and the [project plan](docs/PROJECT_PLAN.md) for future work.

## Contributing and licensing

Feedback on production or reproduction issues is welcome, along with improvements to the docs, examples, and tools.
See the [contributing guide](CONTRIBUTING.md) and [v0.1.0 release notes with English summary](docs/release-notes/v0.1.0.md#英文摘要).
See [AGENTS.md](AGENTS.md) for the repository’s verification and commit conventions.

Original code, documentation, example source, and original scripts use the [MIT License](LICENSE).
Remotion is licensed separately. Other materials with licensing notices follow their stated terms.
See the [third-party notices](THIRD_PARTY_NOTICES.md) for dependencies, fonts, models, and example media.

[repository]: https://github.com/haoaoqikf/material2video
[solar-frame]: docs/site/assets/hero.jpg
[solar-source]: examples/spatial-3d/solar-system-journey/README.md
[gdp-source]: examples/data-evolution/china-us-russia-gdp-per-capita-glass/README.md
[work-nvidia-revenue-market-cap]: https://haoaoqikf.github.io/material2video/work-nvidia.html
[video-solar-system-journey]: https://haoaoqikf.github.io/material2video/work-solar-system.html
