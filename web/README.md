# web/ —— 参考源码、契约页与仓库测试夹具

这里是 Material2Video 的**可选组件参考源码与仓库测试夹具**：React composition、逐帧宿主、结构化来源画面与渲染契约页都在这里，供作品递归复制采用和在仓库内验证，不是作品运行时，也没有公开 SDK 入口。作品使用自己目录内的源码、依赖锁与脚本运行；内容层（材料与分镜 JSON）与配音层（Python 的 `m2v prepare`）不在这里。代码分层、模块边界与依赖方向见 [ARCHITECTURE.md](../ARCHITECTURE.md)；渲染、量测与契约页细节见[渲染引擎](../.agents/skills/material2video/references/render-engine.md)与[代码场景运行契约](../.agents/skills/material2video/references/code-scene-runtime.md)。

## 目录分层

- **共享场景与成片参考**：`src/code-scene/`、`src/scene-film/`、`src/runtime/`、`src/contract/`、`src/production/`、`src/styles/`、`src/assets/`，以及 `Root.tsx`、`frames.ts`、`fonts.ts`、`video-config.ts`。三类共用 `SceneFilm` composition。
- **动效参考**：可采用确定性原语、圆弧路径、CSS 变换、曲线几何、Canvas 绘制与粒子效果。实际用法见[共享动效组件](../.agents/skills/material2video/references/code-scene-runtime.md#共享动效组件)。
- **结构化来源画面参考**：`src/types/financial/`、`src/types/building_construction/`、`src/types/vehicle_showcase/` 提供可由分镜场景调用的组件与计算，不注册额外 composition。
- **具体作品代码**：作品内容目录下的 `scenes/` 与 `assets/`，不放进 `src/`；采用参考源码时随作品递归携带实际依赖与资源。

## 环境要求

| 依赖 | 版本 | 说明 |
| --- | --- | --- |
| Node.js | 22.12+（本机实测 22.23.2） | 供 Remotion 与 Vite 使用 |
| pnpm | 10.15.0 | 使用随附的 `pnpm-lock.yaml` |

首次执行：

```bash
cd web
pnpm install --frozen-lockfile
```

`package.json` 的 `pnpm.onlyBuiltDependencies` 已登记 `esbuild`。如使用参考渲染脚本，按当前 Remotion 安装提示准备对应的浏览器。

## 常用命令

命令都要在 `web/` 下执行（`remotion.config.ts` 里的 `@/` 别名按 `process.cwd()` 解析）。

```bash
pnpm sync:fonts     # 把字体清单中的共享资产同步到 public/fonts（构建前自动跑）
pnpm dev            # 起契约页开发服务（http://localhost:5178/contract.html）
pnpm build          # 同步字体 + 类型检查 + 构建契约页到 dist/contract
pnpm studio         # 起 Remotion Studio，逐帧拖动查看画面
pnpm typecheck      # 只做类型检查
pnpm test           # 单元测试
```

真实渲染不在 `web/` 里执行：每部作品在自身目录内运行 `uv run python scripts/video.py render`，或由仓库根入口委托：

```bash
uv run m2v render --project <作品目录>
```

`m2v` 负责路径归属、契约校验与交付结果复核，实际渲染由作品自己的 `scripts/remotion-render.mjs` 逐帧执行。`web/scripts/` 下同名脚本是参考实现与仓库测试使用的副本。两边分工是硬边界：**Python 判定，Node 只执行**；中间靠 `__M2V_COMPOSITION__` / `__M2V_PROGRESS__` 前缀行通信，不解析 Remotion 日志。

## 渲染脚本

```bash
node scripts/remotion-render.mjs --bundle <打包目录> --props <分镜> [--out <mp4>]
  [--crf 18] [--preset medium] [--frames 0-29] [--metadata-only]
```

`--bundle` 由 `npx remotion bundle src/index.ts --out-dir <目录>` 产出。走 CLI 打包而不是 `@remotion/bundler` 的 `bundle()`，是因为只有 CLI 会读 `remotion.config.ts`，`@/` 别名与 Tailwind 因此只在一处配置。每次渲染使用**新的**打包目录：复用固定目录会在源码改动后渲出旧画面，而这种错误没有症状。`--metadata-only` 只报元数据不渲染，用于开渲前对齐画面声明时长与分镜累计时长。

## 渲染契约

契约页把 composition 挂进可被浏览器自动化驱动的页面，暴露 `window.__M2V__` 的 `version`、`fps`、`width`、`height`、`durationInFrames`、`ready()`、`seekToFrame()` 与 `currentFrame()`。字段语义、版本拒绝规则与量测边界见[代码场景运行契约](../.agents/skills/material2video/references/code-scene-runtime.md)。两条构建路径（Vite 契约页与 Remotion 渲染）编译同一份 `src/` 与样式入口，因此量测画面与成片同源。

## 字体

随仓库分发的共享字体由 `src/fonts.ts` 在运行时通过 CSS Font Loading API 注册，URL 用相对路径 `fonts/<文件>`。字体二进制不入库，由仓库根 `fonts/registry.json` 与 `fonts/fetch.py` 恢复；构建前 `scripts/sync-fonts.mjs` 从字体仓同步到 `public/fonts/` 并核对摘要，缺失或摘要不符会让构建失败。恢复、缓存、许可与故障处理见[字体仓](../fonts/README.md)。

## 许可证

Remotion、前端依赖和字体的版本及许可见[第三方声明](../THIRD_PARTY_NOTICES.md)。
