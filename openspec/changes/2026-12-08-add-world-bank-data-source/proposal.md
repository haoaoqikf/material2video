## 动机

数据演化作品已经连续三次手写世界银行 WDI 取数与校验：`examples/data-evolution/china-japan-korea-gni-per-capita`（GNI 图表集法）、`videos/data-evolution/china-us-japan-gdp-per-capita` 与 `videos/data-evolution/china-us-india-gdp-per-capita`（人均 GDP）。三份脚本各自实现分页拼接、年份连续性、空值与非正数校验、来源元数据与摘要，逻辑相近但无法复用，也无法跨作品对照口径。

## 变更内容

- `m2v data` 增加 `world-bank` 子命令：按指标 ID、国家组和年份区间取数，生成作品内快照，写入前校验分页完整性、逐年连续、无空值与非正数。
- 快照 MUST 记录指标、指标名称、单位、来源 URL、WDI `lastupdated` 与检索时间。
- 数据演化分镜新增结构化来源种类 `world-bank-series`；快照与语义校验结果进入准备指纹，场景从作品内快照读取，渲染不访问网络。

## 能力

### 修改能力

- `typed-scene-sources`：增加世界银行 WDI 序列作为数据演化的结构化来源，并给出取数入口与快照契约。

## 影响

主项目 `src/m2v/data`、分镜 v9 来源校验、数据演化参考文档与示例。本轮不实现：现状由各作品自带脚本完成（见 `videos/data-evolution/china-us-india-gdp-per-capita/scripts/fetch-wdi.py`），把它收进共享入口会改变来源契约、准备指纹与离线渲染边界，须按本变更实现、验证并归档后才能写成已支持。
