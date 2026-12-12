## Why

三类视频已共用独立作品和代码场景。金融行情、建筑建造和汽车展示的专用来源在当前示例中没有使用，继续维护公开入口会扩大分镜契约和交付测试范围。

## What Changes

- **破坏性变更** 移除三个专用题材的代码、指南、结构化来源接口和 `m2v data` 命令。主项目与独立作品明确拒绝旧来源字段。
- 删除仅用于开发的 Painter 演示页及退役分支的专用依赖，保留可复用的绘图和动效原语。
- 撤销未实施的共享 WDI 取数提案。各作品继续使用自己的取数脚本和本地快照。
- 保留素材库、参考素材获取、作品导入、本地资源验证和三个固定示例。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `typed-scene-sources`：退役整个专用来源能力。
- `three-video-types`：统一分镜拒绝退役字段，作品继续从本地导入数据。
- `modular-video-production`：移除 `m2v data`，保留现行制作辅助入口。
- `react-code-scenes`：改用作品本地数据导入，保留场景运行边界。
- `shared-motion`：保留通用图表几何，删除对金融场景的专属约定。
- `keynote-design-system`：将可选令牌的示例条件改为适用的作品本地场景。

## Impact

CLI、统一分镜校验、作品准备、场景上下文、固定示例中的运行时副本、参考组件、测试与制作文档。工程仍为 project v3，分镜仍为 v9。
