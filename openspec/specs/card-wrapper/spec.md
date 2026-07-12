# Card Wrapper Specification

## Purpose
Card 共享容器组件，为 code / mermaid / echarts 三类 block 提供统一的卡片容器：标题栏（语言/图表类型标签）、工具栏（复制/下载/展开收起）、内容区。同时支持占位状态，为异步渲染块（mermaid / echarts）提供无闪烁的占位→完成过渡。

## Requirements

### Requirement: Card structure
The system SHALL render a Card with three zones: title bar, toolbar, and content area.

#### Scenario: Card container layout
- **WHEN** a code, mermaid, or echarts block is rendered
- **THEN** the output SHALL be wrapped in a Card container with `data-card-type` attribute
- **THEN** the Card SHALL contain a title bar (type label), toolbar, and content area

#### Scenario: Type label
- **WHEN** a code block has language "javascript"
- **THEN** the title bar SHALL display "javascript" as the language label
- **WHEN** a mermaid block is rendered
- **THEN** the title bar SHALL display "Mermaid" as the chart type label
- **WHEN** an echarts block is rendered
- **THEN** the title bar SHALL display "ECharts" as the chart type label

### Requirement: Copy button
The system SHALL provide a copy button in the toolbar that copies the raw source content to clipboard.

#### Scenario: Copy to clipboard
- **WHEN** user clicks the copy button on a Card
- **THEN** the raw source content (code / mermaid syntax / echarts JSON) SHALL be copied to clipboard
- **THEN** the copy button SHALL briefly show a "copied" visual feedback

### Requirement: Download button
For mermaid and echarts Cards, the system SHALL provide a download button in the toolbar.

#### Scenario: Download SVG (mermaid)
- **WHEN** user clicks download on a mermaid Card
- **THEN** the rendered SVG SHALL be downloaded as a `.svg` file

#### Scenario: Download PNG (echarts)
- **WHEN** user clicks download on an echarts Card
- **THEN** the chart SHALL be exported and downloaded as a `.png` file

### Requirement: Expand/collapse toggle
The system SHALL provide an expand/collapse toggle for Cards whose content exceeds a configurable height threshold.

#### Scenario: Auto-collapse on height
- **WHEN** the Card content height exceeds the configured threshold (default 400px)
- **THEN** the Card SHALL render in collapsed state with a "Show more" button
- **WHEN** user clicks "Show more"
- **THEN** the Card SHALL expand to full height

#### Scenario: No collapse for short content
- **WHEN** the Card content height is below the configured threshold
- **THEN** no expand/collapse toggle SHALL be displayed

### Requirement: Placeholder state support
The Card SHALL support a placeholder state for async blocks (mermaid/echarts) during rendering, maintaining the same outer structure.

#### Scenario: Placeholder structure consistency
- **WHEN** an async block (mermaid/echarts) enters placeholder state
- **THEN** the Card SHALL render with the same title bar and toolbar structure
- **THEN** toolbar buttons (copy/download/expand) SHALL be disabled (greyed out)
- **THEN** the content area SHALL show a skeleton/shimmer placeholder with estimated min-height

#### Scenario: Placeholder to complete transition
- **WHEN** the async rendering completes and the actual SVG/canvas replaces the placeholder
- **THEN** the title bar and toolbar SHALL remain at the same position (no layout shift)
- **THEN** toolbar buttons SHALL become enabled
- **THEN** the transition SHALL use CSS opacity cross-fade (see placeholder-strategy spec)
