# Stream Reception Specification

## Purpose
SSE 协议解析与缓冲层，处理 content / reasoning_content / tool_calls 三通道的接收、聚合与分派。

## Requirements

### Requirement: SSE protocol parsing
The system SHALL parse SSE delta events and extract three delta types: `content`, `reasoning_content`, and `tool_calls`.

#### Scenario: Parse content delta
- **WHEN** SSE delta has `{ content: "你好" }`
- **THEN** the text SHALL be appended to the content buffer

#### Scenario: Parse reasoning_content delta
- **WHEN** SSE delta has `{ reasoning_content: "思考中..." }`
- **THEN** the text SHALL be appended to the reasoning buffer

#### Scenario: Parse tool_calls delta
- **WHEN** SSE delta has `{ tool_calls: [{ index: 0, function: { arguments: "..." } }] }`
- **THEN** arguments SHALL be aggregated by index

### Requirement: Content buffering with rAF flush
The system SHALL buffer incoming content text and flush to the parser on requestAnimationFrame.

#### Scenario: Flush on rAF
- **WHEN** content text is buffered and rAF fires
- **THEN** buffered text SHALL be sent to IncrementalParser in one batch
- **THEN** buffer SHALL be cleared after flush

#### Scenario: Empty buffer skip
- **WHEN** rAF fires but buffer is empty
- **THEN** no flush SHALL occur

### Requirement: Reasoning buffer flush
The system SHALL flush the reasoning buffer as a `thinking` block when the first `content` delta arrives.

#### Scenario: Flush reasoning on content arrival
- **WHEN** reasoning_content has been accumulating and first content delta arrives
- **THEN** accumulated reasoning SHALL be flushed as a thinking block
- **THEN** reasoning buffer SHALL be cleared

### Requirement: Tool_calls assembly
The system SHALL aggregate tool_calls arguments by index across multiple deltas.

#### Scenario: Multi-delta tool call assembly
- **WHEN** tool_calls arguments arrive in fragments
- **THEN** fragments SHALL be concatenated by index
- **WHEN** finish_reason arrives
- **THEN** complete tool_call block SHALL be emitted
