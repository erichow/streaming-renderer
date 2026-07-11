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
