# External API Specification

## Purpose
`StreamingRenderer` 实例的外部 API 规范，定义构造函数配置、核心方法和生命周期回调，供宿主应用调用。

## Requirements

### Requirement: Constructor and plugin registration
The system SHALL accept a configuration object at construction time with target element, plugin list, and per-plugin options.

#### Scenario: Constructor with target and plugins
- **WHEN** `new StreamingRenderer({ target: element, plugins: [...] })` is called
- **THEN** the renderer SHALL mount to the given target element
- **THEN** only the specified plugins SHALL be registered for routing

#### Scenario: Per-plugin configuration
- **WHEN** constructor options include `markdown: { engine: 'marked' }` and `mermaid: { theme: 'default' }`
- **THEN** each plugin SHALL receive its own configuration object
- **THEN** plugins not listed in the `plugins` array SHALL NOT be loaded or configured

#### Scenario: Lifecycle callbacks
- **WHEN** constructor options include `onBlockComplete`, `onToolCall`, or `onError` callbacks
- **THEN** the renderer SHALL call `onBlockComplete(block)` when any block finishes rendering
- **THEN** the renderer SHALL call `onToolCall(toolCall)` when a tool_call block arrives
- **THEN** the renderer SHALL call `onError(err)` on any unrecoverable rendering error

### Requirement: handleSSEEvent method
The system SHALL expose `handleSSEEvent(delta)` to feed SSE delta objects into the rendering pipeline.

#### Scenario: Feed content delta
- **WHEN** `renderer.handleSSEEvent({ content: "Hello" })` is called
- **THEN** the text SHALL be buffered and eventually rendered as Markdown in the DOM

#### Scenario: Feed reasoning_content delta
- **WHEN** `renderer.handleSSEEvent({ reasoning_content: "Let me think..." })` is called
- **THEN** the reasoning SHALL be buffered and flushed as a thinking block on first content arrival

#### Scenario: Feed tool_calls delta
- **WHEN** `renderer.handleSSEEvent({ tool_calls: [{ index: 0, function: { name: "search", arguments: "..." } }] })` is called
- **THEN** arguments SHALL be aggregated by index and flushed as tool_call blocks on finish_reason

### Requirement: injectMessage method
The system SHALL expose `injectMessage(message)` to inject non-streaming messages (e.g., tool results) into the rendering pipeline.

#### Scenario: Inject tool result
- **WHEN** `renderer.injectMessage({ role: "tool", tool_call_id: "xxx", content: "result text" })` is called
- **THEN** a tool_result block SHALL be rendered and associated with the matching tool_call via `data-tool-call-id`
- **THEN** the associated tool_call card status SHALL update to "completed"

#### Scenario: Inject user/assistant message
- **WHEN** `renderer.injectMessage({ role: "user", content: "Hello" })` is called
- **THEN** the message SHALL be rendered as a new message block in the DOM

### Requirement: stop method
The system SHALL expose `stop()` to abort the current streaming generation and clean up all in-progress rendering.

#### Scenario: Stop during generation
- **WHEN** `renderer.stop()` is called during active streaming
- **THEN** the AbortController for the current generation SHALL be aborted
- **THEN** all in-progress async renders (mermaid/echarts) SHALL be cancelled
- **THEN** all unreplaced placeholders SHALL be removed from the DOM
- **THEN** unclosed half-complete blocks SHALL be discarded

#### Scenario: Stop when idle
- **WHEN** `renderer.stop()` is called with no active generation
- **THEN** the call SHALL be a no-op without errors

### Requirement: flush method
The system SHALL expose `flush()` to force immediate consumption of all buffered content.

#### Scenario: Force flush
- **WHEN** `renderer.flush()` is called
- **THEN** all buffered text, reasoning, and tool_calls SHALL be flushed immediately
- **THEN** the output SHALL be rendered without waiting for the next rAF cycle

### Requirement: reset method
The system SHALL expose `reset()` to clear all rendered content and internal state for a new conversation round.

#### Scenario: Reset for new conversation
- **WHEN** `renderer.reset()` is called
- **THEN** all rendered DOM content SHALL be cleared
- **THEN** the block-id map SHALL be cleared
- **THEN** all internal buffers (content, reasoning, tool_calls) SHALL be cleared
- **THEN** a new AbortController SHALL be created for the next generation

### Requirement: destroy method
The system SHALL expose `destroy()` to permanently tear down the renderer instance and release all resources.

#### Scenario: Destroy renderer
- **WHEN** `renderer.destroy()` is called
- **THEN** the current streaming generation SHALL be aborted (if active)
- **THEN** all DOM content SHALL be removed from the target element
- **THEN** all internal state, buffers, and event listeners SHALL be released
- **THEN** the instance SHALL be unusable after destroy
