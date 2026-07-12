# Plugin System Specification

## Purpose
插件注册与分发机制，核心零依赖，各渲染器以插件形式按需加载，通过 BlockRouter 按 block type 分发。

## Requirements

### Requirement: Plugin registration
The system SHALL allow renderer plugins to register themselves with a unique type name.

#### Scenario: Register a plugin
- **WHEN** a plugin calls register({ type: 'markdown', render: fn })
- **THEN** the BlockRouter SHALL route blocks of that type to the registered renderer
- **THEN** registering a duplicate type SHALL emit a warning

### Requirement: Plugin interface
A plugin SHALL export a `type` string identifier and a `render` function.

#### Scenario: Plugin structure
- **WHEN** a plugin is loaded
- **THEN** it SHALL have `.type` property (string)
- **THEN** it SHALL have `.render()` method that accepts a block object and returns an HTMLElement or Promise<HTMLElement>

### Requirement: Optional dependencies
Each plugin SHALL manage its own external dependencies (marked, highlight.js, etc.) and SHALL NOT be bundled in the core.

#### Scenario: Plugin dependency isolation
- **WHEN** markdown plugin is imported
- **THEN** marked SHALL be imported only within the plugin file
- **THEN** core package SHALL have no dependency on marked

### Requirement: Block type enumeration
The system SHALL support the following block types, each routed to a registered plugin:

| Block type | Source | Plugin | Sync / Async |
|-----------|--------|--------|--------------|
| `thinking` | StreamController (reasoning flush) | thinking-display | Sync (sub-renders Markdown internally) |
| `tool_call` | StreamController (tool_calls flush) | tool-call-display | Sync |
| `tool_result` | Message list (injectMessage) | tool-result-display | Sync |
| `markdown` | IncrementalParser | markdown-render | Sync |
| `code` | IncrementalParser (fence) | code-highlight | Sync |
| `mermaid` | IncrementalParser (fence) | mermaid-render | **Async** |
| `echarts` | IncrementalParser (fence) | echarts-render | **Async** |

#### Scenario: Unknown block type
- **WHEN** a block with an unregistered type arrives at BlockRouter
- **THEN** a warning SHALL be emitted
- **THEN** the block SHALL be skipped gracefully without breaking the rendering pipeline

### Requirement: Sync/async render distinction
The BlockRouter SHALL handle sync and async plugins differently based on the return type of `render()`.

#### Scenario: Sync plugin invocation
- **WHEN** a block is routed to a sync plugin (render returns HTMLElement)
- **THEN** the HTMLElement SHALL be immediately inserted into the DOM via DOM Controller
- **THEN** the next block SHALL be processed without waiting

#### Scenario: Async plugin invocation
- **WHEN** a block is routed to an async plugin (render returns Promise<HTMLElement>)
- **THEN** a placeholder SHALL be inserted immediately following the placeholder-strategy spec
- **THEN** the BlockRouter SHALL NOT block — subsequent blocks SHALL be processed immediately
- **THEN** when the Promise resolves, the placeholder SHALL be replaced via DOM Controller

#### Scenario: Async plugin cancellation
- **WHEN** the AbortController signals abort while an async render Promise is pending
- **THEN** the Promise race SHALL reject with AbortError
- **THEN** the BlockRouter SHALL signal DOM Controller to remove the corresponding placeholder
