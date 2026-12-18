## MODIFIED Requirements

### Requirement: 使用边界

系统 MUST 移除 ref fetch 和 ref verify。仅在用户明确指定时，ref audio 可将本地视频音轨提取到指定作品供 soundtrack.music 使用，保留用户原文、许可状态和第三方风险，参考画面不得因此进入成片。

#### Scenario: 默认边界
- **WHEN** 仅借鉴参考作品
- **THEN** 不复用音轨或参考画面

#### Scenario: 用户明确指定复用
- **WHEN** 用户明确指定当前作品复用一条音轨
- **THEN** 只将该音轨用于本作品音乐，记录实际许可状态

#### Scenario: 入库检查
- **WHEN** 提交改动
- **THEN** 参考原件、用户素材与提取结果不入库

#### Scenario: 旧入口
- **WHEN** 请求平台下载、校验、以链接或旧目录提取
- **THEN** 参数或文件校验失败，不访问平台或改写素材

### Requirement: 参考音轨提取

`m2v ref audio <本地视频> --project <工程> --user-authorized <原文>` MUST 提取第一音频流为 48 kHz PCM 16-bit WAV，保留声道，最长 600 秒。默认名 ref- 加视频 SHA-256 前 12 位。支持安全的 --name、--json、--force。assets/audio 下的同名 provenance MUST 记录文件名、视频与音频摘要和大小、提取参数、工具、授权与作品。结果包含按项目帧率向上取整的编排帧数及音乐片段。

#### Scenario: 本地提取与复用
- **WHEN** 输入视频、工程、授权和已有 WAV 与凭据一致
- **THEN** 复用音轨，并按 30 或 60 fps 给出当前时间轴。冲突时须显式 --force 才可成对替换。

#### Scenario: 无效输入或中途变化
- **WHEN** 缺少授权、文件非视频、没有音轨、提取时源文件变化、名称越界或操作失败
- **THEN** 失败并保持已有文件，无部分输出

#### Scenario: 参考音轨时间轴帧率
- **WHEN** 为30或60 fps的作品提取参考音轨
- **THEN** provenance保留60 fps分析帧数，命令片段按作品帧率给出编排帧数及时间轴fps

#### Scenario: 成功提取
- **WHEN** 本地视频可读、视频含音频流，且命令提供 `--user-authorized`
- **THEN** 作品 `assets/audio/` 下出现 WAV 与 provenance，摘要和时长与实际文件一致，源视频不变

#### Scenario: 缺少授权说明
- **WHEN** 未提供 `--user-authorized`
- **THEN** 命令拒绝执行，不写任何音频

#### Scenario: 参考摘要不符
- **WHEN** 参考视频在提取期间被替换或缺失
- **THEN** 命令停止并报错并指出具体文件

#### Scenario: 覆盖保护
- **WHEN** 目标音频已存在且来源或摘要不一致
- **THEN** 命令拒绝覆盖；只有 `--force` 才同时替换音频与 provenance

#### Scenario: 无音频流
- **WHEN** 参考视频没有音频流
- **THEN** 命令失败并说明该作品无法复用音频

#### Scenario: 名称越界
- **WHEN** 名称为 `../escape`、`a/b`、`CON` 或以 `.wav` 结尾
- **THEN** 命令拒绝执行，`assets/audio/` 外不产生文件

## REMOVED Requirements

### Requirement: 分享输入解析
**Reason**: 三类制作保留基础搜索、导入和本地音轨，撤下通用素材工作流和平台采集。
**Migration**: 使用已有本地文件或公开直链，保留原件和来源记录。

### Requirement: 详情提取路径
**Reason**: 三类制作保留基础搜索、导入和本地音轨，撤下通用素材工作流和平台采集。
**Migration**: 使用已有本地文件或公开直链，保留原件和来源记录。

### Requirement: 媒体下载
**Reason**: 三类制作保留基础搜索、导入和本地音轨，撤下通用素材工作流和平台采集。
**Migration**: 使用已有本地文件或公开直链，保留原件和来源记录。

### Requirement: 来源与摘要留证
**Reason**: 三类制作保留基础搜索、导入和本地音轨，撤下通用素材工作流和平台采集。
**Migration**: 使用已有本地文件或公开直链，保留原件和来源记录。

### Requirement: 留证校验
**Reason**: 三类制作保留基础搜索、导入和本地音轨，撤下通用素材工作流和平台采集。
**Migration**: 使用已有本地文件或公开直链，保留原件和来源记录。
