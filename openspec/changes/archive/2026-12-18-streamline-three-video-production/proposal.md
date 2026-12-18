## Why

三类作品已使用独立运行时，通用素材库、平台抓取、候选稿管理和重复执行代码仍增加维护成本。

## What Changes

- **BREAKING** 退役跨作品素材库、平台获取及索引、抖音下载校验和候选稿命令。
- **BREAKING** 参考音轨直接取自本地视频。文章只读 article.md，遇到旧采用稿明确停止。
- 集中制作执行职责到作品，保留基础导入、素材审核、三类研究和独立交付验证。

## Capabilities

### New Capabilities

### Modified Capabilities

- `modular-video-production` 缩减制作辅助命令，明确文章输入。
- `reference-media-acquisition` 改用本地视频提取。
- `material-sourcing` 合并选材与台账指导。
- `video-frame-rate` 修正三部现行示例。

### Removed Capabilities

- `material-acquisition` 退役批量获取。
- `material-selection-library` 退役工作库与选择协议。
- `material-index-retrieval` 退役索引和检索。
- `material-library-organization` 退役组织和浏览。

## Impact

涉及主项目、基础模板、三个独立示例、参考工程、文档和测试。个人工程和库文件留在原位。
