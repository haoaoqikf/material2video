## MODIFIED Requirements

### Requirement: 图表几何统一来源

可选的共享点列几何 SHALL 支持直线、单调、阶梯与 Catmull-Rom 曲线。采用时，场景负责业务时间轴与坐标映射。

#### Scenario: 风格平滑曲线
- **WHEN** 场景用共享几何将单调点列绘制成单调曲线
- **THEN** 曲线经过原始点并保持点列的单调性。
