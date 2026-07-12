# Placeholder Strategy Specification

## Purpose
异步渲染块（Mermaid / ECharts）的占位符策略规范，定义占位符的结构、高度预估、CSS 过渡动画以及连续异步块防抖机制，消除流式渲染过程中的视觉闪烁。

## Requirements

### Requirement: Placeholder wraps in CardWrapper
Async block placeholders SHALL be rendered inside the same CardWrapper structure as the final output, ensuring the outer frame does not shift during replacement.

#### Scenario: Placeholder Card structure
- **WHEN** a mermaid or echarts block arrives and async rendering begins
- **THEN** a CardWrapper SHALL be rendered immediately as the placeholder
- **THEN** the Card SHALL have the same title bar and toolbar as the final render (buttons disabled)
- **THEN** the content area SHALL contain a skeleton/shimmer placeholder instead of the spinner

#### Scenario: No frame mutation on replace
- **WHEN** the async rendering completes and the actual content replaces the placeholder
- **THEN** only the content area SHALL change
- **THEN** the title bar and toolbar position SHALL NOT shift
- **THEN** the Card's outer dimensions SHALL NOT cause Cumulative Layout Shift (CLS)

### Requirement: Height estimation
The system SHALL estimate the rendered height to set a `min-height` on the placeholder, preventing layout jump on replacement.

#### Scenario: Mermaid height estimation
- **WHEN** a mermaid block arrives
- **THEN** the system SHALL count newline characters (`\n`) in the mermaid source to estimate node count
- **THEN** min-height SHALL be set to `max(200px, lineCount * 90px)`
- **THEN** if the source contains `subgraph`, an additional 120px SHALL be added
- **THEN** the skeleton placeholder SHALL fill the full estimated height via inline `height` style (not just CSS `min-height`), so the shimmer covers the entire card body

#### Scenario: ECharts height estimation
- **WHEN** an echarts block arrives
- **THEN** the system SHALL parse the JSON option and read `width` / `height` fields if present
- **THEN** if no explicit dimensions, min-height SHALL default to 300px for pie/gauge charts or 400px for other chart types
- **THEN** if JSON parsing fails, min-height SHALL fall back to 300px

#### Scenario: Fallback height
- **WHEN** no height information can be extracted from the block content
- **THEN** min-height SHALL default to 300px

#### Scenario: Oversized result tolerance
- **WHEN** the actual rendered SVG/canvas height exceeds the estimated min-height
- **THEN** the CardWrapper SHALL naturally expand to fit the content without clipping

### Requirement: CSS cross-fade transition
The system SHALL transition from placeholder to actual content using a CSS opacity cross-fade rather than an instant swap.

#### Scenario: Cross-fade setup
- **WHEN** the placeholder is rendered
- **THEN** the content area SHALL contain two overlapping child nodes: the placeholder element and the actual content element
- **THEN** both nodes SHALL be positioned with `position: absolute` inside a `position: relative` container

#### Scenario: Cross-fade execution
- **WHEN** async rendering completes
- **THEN** the placeholder opacity SHALL transition from 1 to 0 over 200ms
- **THEN** the actual content opacity SHALL transition from 0 to 1 over 200ms
- **THEN** the CSS transition property SHALL be `opacity 0.2s ease`

#### Scenario: Cleanup after transition
- **WHEN** the cross-fade transition completes (200ms)
- **THEN** the placeholder DOM node SHALL be removed from the content area

### Requirement: Consecutive async block debounce
The system SHALL prevent visual jitter when multiple async blocks complete in rapid succession during streaming.

#### Scenario: Same-frame batch replace
- **WHEN** multiple async blocks complete within the same requestAnimationFrame cycle
- **THEN** all placeholder→content replacements SHALL be executed in a single batch
- **THEN** only one layout recalculation SHALL be triggered

#### Scenario: Minimum placeholder display time (optional, configurable)
- **WHEN** the config option `minPlaceholderDuration` is set (e.g., 300ms)
- **THEN** even if rendering completes faster, the placeholder SHALL remain visible for at least the configured duration
- **THEN** this SHALL be implemented via `Promise.all([renderPromise, delay(minPlaceholderDuration)])`

#### Scenario: Staggered reveal
- **WHEN** multiple async blocks complete and are scheduled for replacement in the same batch
- **THEN** each replacement SHALL start its cross-fade 50ms after the previous one
- **THEN** the stagger SHALL prevent the visual impression of simultaneous jumping
