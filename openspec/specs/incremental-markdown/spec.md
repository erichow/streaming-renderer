# Incremental Markdown Specification

## Purpose
流式 Markdown 增量解析层，通过 rAF 帧缓冲 + 全量重解析 + block-id 增量 patch 实现流式文本到 block 列表的转换。

## Requirements

### Requirement: Full re-parse on flush
The system SHALL take all accumulated text and run `marked.parse()` to produce a complete block list.

#### Scenario: Full re-parse
- **WHEN** rAF flush triggers
- **THEN** marked.parse() SHALL be called on the complete accumulated text
- **THEN** a list of structured blocks SHALL be returned

### Requirement: Incomplete block detection
The system SHALL detect incomplete syntax blocks and exclude them from the parsed block list.

#### Scenario: Unclosed code fence
- **WHEN** text contains ```mermaid but no closing ```
- **THEN** the mermaid code block SHALL NOT be emitted as a complete block
- **THEN** the incomplete content SHALL remain in the buffer for next frame

#### Scenario: Fenced code emission on closure
- **WHEN** previously unclosed ```mermaid receives the closing ```
- **THEN** a mermaid block SHALL be emitted immediately
- **THEN** the block SHALL be marked as `isComplete: true`

### Requirement: Text block emission
The system SHALL split parsed Markdown into text blocks for streaming update.

#### Scenario: Text block ordering
- **WHEN** marked.parse() produces multiple HTML sections
- **THEN** each section SHALL be emitted as a separate text block
- **THEN** blocks SHALL preserve original source order

### Requirement: Stable block identity
The system SHALL assign stable block IDs based on content start position for incremental diff.

#### Scenario: Stable ID across flushes
- **WHEN** the same text appears in two consecutive flushes
- **THEN** its block ID SHALL remain the same
- **THEN** DOM Controller can skip re-rendering unchanged blocks
