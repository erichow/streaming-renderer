# Incremental Markdown Specification

## Purpose
流式 Markdown 增量解析层，通过 rAF 帧缓冲 + 全量重解析 + block-id 增量 patch 实现流式文本到 block 列表的转换。

## Requirements

### Requirement: Stable-zone re-parse on flush
The system SHALL find the last complete newline as the "stable zone" boundary, and run `marked.parse()` only on the stable portion of accumulated text.

#### Scenario: Stable-zone parsing
- **WHEN** rAF flush triggers
- **THEN** the system SHALL locate the last `\n` in the accumulated text as the stable boundary
- **THEN** marked.parse() SHALL be called only on text up to that boundary
- **THEN** any trailing incomplete line SHALL be retained in the buffer for the next frame
- **THEN** a list of structured blocks SHALL be returned from the stable portion

#### Scenario: No newline in buffer
- **WHEN** the accumulated text contains no `\n`
- **THEN** the entire text SHALL be treated as incomplete and retained in buffer
- **THEN** no blocks SHALL be emitted from this flush

### Requirement: Incomplete block detection
The system SHALL detect incomplete syntax blocks and exclude them from the parsed block list.

#### Scenario: Unclosed code fence
- **WHEN** text contains an opening fence (e.g., ` ```mermaid`, ` ```javascript`, ` ```echarts`) without a closing ` ``` `
- **THEN** the fenced block SHALL NOT be emitted as a complete block
- **THEN** the incomplete content SHALL remain in the buffer for next frame

#### Scenario: Fenced code emission on closure
- **WHEN** a previously unclosed fence receives the closing ` ``` `
- **THEN** the corresponding code/mermaid/echarts block SHALL be emitted immediately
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
