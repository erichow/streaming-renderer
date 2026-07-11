## ADDED Requirements

### Requirement: Tool call card display
The system SHALL render tool_calls as cards showing function name and arguments.

#### Scenario: Tool card rendering
- **WHEN** a tool_call block arrives
- **THEN** a card SHALL be displayed with the tool/function name
- **THEN** the arguments SHALL be rendered as JSON

#### Scenario: Argument preview
- **WHEN** tool arguments are short (under configurable maxArgsPreview)
- **THEN** arguments SHALL be displayed inline
- **WHEN** tool arguments exceed the preview length
- **THEN** the full arguments SHALL be collapsible

### Requirement: Tool call status
The system SHALL show the current status of each tool call.

#### Scenario: Status icon
- **WHEN** tool_call is newly created (waiting for result)
- **THEN** a "waiting" icon SHALL be displayed (🔧)
- **WHEN** tool result is received for this call
- **THEN** the icon SHALL update to "completed" (✅)

#### Scenario: Multiple tool calls
- **WHEN** multiple tool_calls arrive in one delta
- **THEN** each SHALL be rendered as a separate card
- **THEN** they SHALL be ordered by their index
