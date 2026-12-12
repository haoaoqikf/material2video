## ADDED Requirements

### Requirement: 拒绝退役的分镜来源字段

project v3 与分镜 v9 继续用于三类作品。系统 MUST 拒绝顶层 `sources` 和幕内 `content.sourceIds`。场景 MUST 仍能通过相对路径导入作品内数据，由现有构建和溯源链路核对。

#### Scenario: 旧来源声明
- **WHEN** 任一作品分镜包含退役的来源字段，包括空对象或空数组
- **THEN** 校验报出对应字段且不生成准备记录。

#### Scenario: 作品内数据与媒体
- **WHEN** 场景导入作品目录内的本地数据或使用已登记的本地媒体
- **THEN** 准备和渲染仍可按现行契约使用这些输入，并绑定实际文件。
