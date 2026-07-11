# ECharts Render Specification

## Purpose
ECharts 图表渲染插件，检测 ````echarts` fence 并解析 JSON option，异步调用 echarts.init().setOption() 渲染图表，渲染期间显示占位符。

## Requirements

### Requirement: Async ECharts rendering
The system SHALL detect ```echarts fenced blocks and render them asynchronously using the ECharts library.

#### Scenario: ECharts block detection
- **WHEN** text contains ````echarts\n{\n  "xAxis": {...}\n}\n````
- **THEN** an echarts block SHALL be created
- **THEN** the JSON option SHALL be parsed

#### Scenario: Chart rendering
- **WHEN** valid ECharts option JSON is parsed
- **THEN** echarts.init().setOption() SHALL be called
- **THEN** a placeholder SHALL be shown during rendering

#### Scenario: Invalid JSON handling
- **WHEN** ECharts option JSON is invalid
- **THEN** the placeholder SHALL show an error message
- **THEN** the raw JSON text SHALL be displayed as fallback

### Requirement: Card wrapper integration
ECharts charts SHALL be rendered inside a CardWrapper with chart type label and download button.

#### Scenario: Download chart as image
- **WHEN** rendered chart has download button and user clicks it
- **THEN** the chart SHALL be exported as a PNG image
