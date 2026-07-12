# Thinking Display Specification

## Purpose
推理过程折叠展示插件，将 reasoning_content 渲染为可折叠的 `<details>` 卡片，支持流式更新、耗时显示和内部 Markdown 子渲染。

## Requirements

### Requirement: Thinking block display
The system SHALL render reasoning_content as a collapsible `<details>` card.

#### Scenario: Initial state
- **WHEN** reasoning begins and first content delta has not yet arrived
- **THEN** a thinking card SHALL be displayed with "思考中..." text

#### Scenario: Collapsible interaction
- **WHEN** the thinking card is rendered
- **THEN** the user SHALL be able to expand/collapse it via click
- **THEN** expanded view SHALL show the full reasoning text as Markdown

#### Scenario: Reasoning completion
- **WHEN** the first content delta arrives (flushing the reasoning buffer)
- **THEN** the thinking card SHALL be marked as complete
- **THEN** the thinking content SHALL NOT change further

### Requirement: Thinking duration display
The system SHALL show the elapsed time of the reasoning phase.

#### Scenario: Duration shown
- **WHEN** reasoning completes
- **THEN** the thinking card SHALL display how long the reasoning took

### Requirement: Visual style consistency
The thinking card SHALL share the same visual style (border-radius, border, spacing) as the CardWrapper component, despite being a functionally different control (`<details>` with collapse as primary action rather than toolbar-based).

#### Scenario: Style match with CardWrapper
- **WHEN** a thinking card and a CardWrapper (code/mermaid/echarts) appear in the same message
- **THEN** both SHALL use the same border-radius, border color, and padding
- **THEN** the thinking card SHALL have no toolbar (its primary action is expand/collapse via `<details>`)

### Requirement: Markdown sub-rendering
The thinking block's content SHALL be rendered as Markdown internally.

#### Scenario: Markdown in reasoning
- **WHEN** reasoning text contains Markdown (lists, code, bold)
- **THEN** the thinking card's expanded content SHALL render it as formatted Markdown
