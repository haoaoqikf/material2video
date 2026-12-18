## MODIFIED Requirements

### Requirement: 新版创作辅助命令

系统 MUST 提供 `m2v author` 的输入审查、状态、关键帧及素材 search/import。系统 MUST 移除 candidate、adopt-candidate 和 assets 的 discover、fetch、index、find、preview、select、library、models、doctor。文章输入 MUST 仅读取 article.md，遇到 article.accepted.md 明确失败，主题输入保持可用。系统 MUST 拒绝 `m2v data`（包括原有 `financial-plan` 子命令）、`m2v author sounds`、`m2v general`、`m2v financial`、`m2v styles`、`m2v migrate` 和 `m2v relocate`。

#### Scenario: 旧命令
- **WHEN** 运行任一已移除命令
- **THEN** 参数解析失败，且不修改作品。

#### Scenario: 旧采用稿
- **WHEN** 文章工程含 article.accepted.md
- **THEN** 管理端在委托前和独立工程在处理文章前均报错，不改写稿件或生成新准备记录
