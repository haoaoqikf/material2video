## MODIFIED Requirements

### Requirement: 类型指定唯一默认风格
系统 MUST 为每个当前类型发布恰好一个带修订号的参考集。每组 MUST 包含真实成片或官方演示作为整体标杆、用于具体机制的专项参考，以及提供语义和工艺依据的官方规范。条目 MUST 记录 `id`、`role`、`url`、`scope`、`observed`、`evidence` 和 `accessedAt`，并登记发布时的探测结果。具备快照时 MUST 登记本地定位和 SHA-256。官方规范用于解释语义和工艺。

| 类型 | 默认参考集 | 风格 |
| --- | --- | --- |
| `text-motion` | `ibm-2x-kinetic-type@1` | IBM 2x Grid Kinetic Typography |
| `data-evolution` | `apple-keynote-presentation@2` | 苹果风格（Apple Design Style） |
| `spatial-3d` | `nasa-svs-scientific-visualization@1` | NASA SVS Scientific Visualization |

数据演化的整体标杆 MUST 是 2026 年 Apple 发布会中从散热机制过渡至持续性能比较的实际成片；官网和开发者资料 MUST 按专项或规范提供可定位证据，覆盖信息层级、图表语义、动效和适用光影。苹果案例的可迁移方法可供三类按问题采用，各类整体目标仍以生效绑定为准。

初始化 MUST 在作品本地版本化绑定文件固化默认参考集及清单摘要。`visualStyle` MUST 只承载 `{id, revision, references[], snapshot?}`。目录发布新修订 MUST NOT 静默改变已有工程的视觉目标。助手 MUST 使用生效参考集判定整体方向，并可围绕实际机制补充专项证据。

对照 MUST 始终纳入窗口的生效整体标杆，另按已声明的条目选取专项及规范。未声明条目时 MUST 保留该窗口的生效用户覆盖。发布证据来自分段官方原片时，取证 MUST 按清单顺序组合受控获取的原始分片，核对整件摘要并向评审提供可观察媒体。

#### Scenario: 按类型初始化

- **WHEN** 初始化任一当前类型且无已登记的用户覆盖
- **THEN** 工程固化该类型的默认参考集及摘要，`m2v types` 可查看其映射，工程脱库后仍可核对同一绑定。

#### Scenario: 目录发布新修订

- **WHEN** 类型目录新增默认参考修订
- **THEN** 后续初始化使用新修订，已初始化工程继续使用原清单及摘要。

#### Scenario: 发布苹果风格修订
- **WHEN** 新建数据演化工程
- **THEN** 系统 MUST 固化修订 2 的实际参考及摘要。已绑定修订 1 的工程仍以其固化清单和摘要核验。

#### Scenario: 官网原片分片进入同轮对照
- **WHEN** 当前窗口的整体标杆登记了原始分片
- **THEN** 工具 MUST 只取登记顺序的分片并核验可观察媒体摘要。取证失败时按实际证据不足处理。

#### Scenario: 当前窗口只需要整体标杆
- **WHEN** 当前窗口未声明专项参考条目且没有生效用户覆盖
- **THEN** 对照 MUST 取该窗口的整体标杆。声明了专项条目或存在适用用户覆盖时，按其适用范围纳入。
