# Tool Result Display Specification

## Purpose
工具结果渲染插件，渲染 tool execution 结果为 Markdown 或格式化 JSON 卡片，通过 data-tool-call-id 与对应 tool_call 关联并更新状态。

## Requirements

### Requirement: Tool result rendering
The system SHALL render tool execution results as cards associated with their corresponding tool_call.

#### Scenario: Text result rendering
- **WHEN** tool result content is plain text/Markdown
- **THEN** it SHALL be rendered as Markdown

#### Scenario: JSON result formatting
- **WHEN** tool result content is JSON
- **THEN** it SHALL be rendered with syntax highlighting and indentation

#### Scenario: Association with tool call
- **WHEN** tool result is rendered
- **THEN** it SHALL be linked to the corresponding tool_call via `data-tool-call-id`

### Requirement: Tool result status update
The system SHALL update the corresponding tool call's status icon when a result arrives.

#### Scenario: Update parent tool call
- **WHEN** tool result is injected via injectMessage()
- **THEN** the matching tool call card's status SHALL change to "completed" (✅)
