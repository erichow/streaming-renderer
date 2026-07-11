# DOM Lifecycle Specification

## Purpose
DOM 增量更新与生命周期管理，通过 data-block-id 映射实现新 block 追加、已有 block 更新、异步占位符管理及中断清理。

## Requirements

### Requirement: Block-ID mapping
The system SHALL maintain a Map of block-id → HTMLElement for all rendered blocks.

#### Scenario: New block appending
- **WHEN** a new block arrives from BlockRouter
- **THEN** a new element SHALL be created with `data-block-id` attribute
- **THEN** it SHALL be appended to the target container
- **THEN** the mapping SHALL be stored

#### Scenario: Existing block update
- **WHEN** a block with existing block-id arrives and content changed
- **THEN** the existing element's content SHALL be updated in-place
- **THEN** no new element SHALL be created

#### Scenario: Unchanged block skip
- **WHEN** a block with existing block-id arrives and content is unchanged
- **THEN** no DOM operation SHALL occur

### Requirement: Async placeholder management
The system SHALL insert a placeholder DOM element for async blocks (Mermaid/ECharts) and replace when rendering completes.

#### Scenario: Placeholder insertion
- **WHEN** a mermaid/echarts block arrives
- **THEN** a placeholder element SHALL be inserted immediately
- **THEN** the async renderer SHALL be invoked

#### Scenario: Placeholder replacement
- **WHEN** async rendering completes
- **THEN** the placeholder SHALL be replaced with the rendered SVG/canvas
- **THEN** the replacement SHALL NOT cause re-rendering on subsequent parser flushes

### Requirement: Stream abort and cleanup
The system SHALL abort all pending async rendering and clean up incomplete blocks on abort signal.

#### Scenario: Abort during async rendering
- **WHEN** the abort signal is received during mermaid/echarts rendering
- **THEN** pending render tasks SHALL be cancelled
- **THEN** placeholders for aborted blocks SHALL be removed

#### Scenario: Abort discards incomplete blocks
- **WHEN** the abort signal is received
- **THEN** any unclosed blocks still in the parser buffer SHALL be discarded
- **THEN** the block-id map SHALL be cleared
