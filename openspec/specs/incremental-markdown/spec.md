## MODIFIED Requirements

### Requirement: Stable-zone re-parse on flush
*(Replaces original "Full re-parse on flush")*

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

### Requirement: Incomplete block detection — generalized
*(Expanded from mermaid-only to generic fence detection)*

#### Scenario: Unclosed code fence
- **WHEN** text contains an opening fence (e.g., ` ```mermaid`, ` ```javascript`, ` ```echarts`) without a closing ` ``` `
- **THEN** the fenced block SHALL NOT be emitted as a complete block
- **THEN** the incomplete content SHALL remain in the buffer for next frame

#### Scenario: Fenced code emission on closure
- **WHEN** a previously unclosed fence receives the closing ` ``` `
- **THEN** the corresponding code/mermaid/echarts block SHALL be emitted immediately
- **THEN** the block SHALL be marked as `isComplete: true`
