## ADDED Requirements

### Requirement: 三类共用场景与本地数据

本要求只约束作品实际采用的本地实现和默认工程模板。主项目 MUST NOT 提供强制运行时 SDK；构建器 MUST 从作品自身安装和锁文件解析依赖，MUST NOT 读取主项目源码或全局依赖登记。参考未被采用时 MUST NOT 成为构建或指纹输入。

三类 MUST 经各作品自己的本地代码场景打包与逐帧采集链路进入单一成片 composition。场景保留已导入媒体、帧驱动动效和安全边界。风格包导入 MUST 被拒绝。

#### Scenario: 本地数据进入场景
- **WHEN** 场景以相对路径导入作品内数据文件
- **THEN** 构建从作品内解析文件，将实际输入绑定到准备指纹。

#### Scenario: 已删除风格导入
- **WHEN** 场景导入 `m2v/style` 或其子路径
- **THEN** 打包明确失败，不回退为未选风格

## REMOVED Requirements

### Requirement: 三类共用场景与结构化来源

**Reason**：三个专用来源及按 ID 传递准备数据的接口已退役。

**Migration**：使用本地数据导入，场景构建和资源边界按「三类共用场景与本地数据」执行。
