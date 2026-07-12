## ADDED Requirements

### Requirement: Security — display only, no execution
The system SHALL render tool_call arguments as plain text without any interpretation or execution.

#### Scenario: Security — display only, no execution
- **WHEN** tool_call arguments contain executable-looking content (function calls, code blocks)
- **THEN** the arguments SHALL be rendered as plain text without any `eval()` or code execution
- **THEN** arguments SHALL NOT be interpreted as JavaScript, shell commands, or any runtime code
