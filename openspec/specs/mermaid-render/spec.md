# Mermaid Render Specification

## Purpose
Mermaid 图表渲染插件，检测 ````mermaid` fence 并异步调用 mermaid.render() 生成 SVG，渲染期间显示占位符，出错时展示源码回退。

## Requirements

### Requirement: Async Mermaid rendering
The system SHALL detect ```mermaid fenced blocks and render them asynchronously using the mermaid library.

#### Scenario: Mermaid block detection
- **WHEN** text contains ````mermaid\ngraph TD\n  A-->B\n````
- **THEN** a mermaid block SHALL be created
- **THEN** mermaid.render() SHALL be called asynchronously

#### Scenario: Placeholder during render
- **WHEN** mermaid block is being rendered
- **THEN** a placeholder SHALL be shown in the DOM (e.g., "Loading chart...")
- **THEN** subsequent text blocks SHALL continue rendering without waiting

#### Scenario: SVG replacement
- **WHEN** mermaid.render() completes
- **THEN** the placeholder SHALL be replaced with the rendered SVG

#### Scenario: Render error handling
- **WHEN** mermaid.render() fails (syntax error, unsupported diagram)
- **THEN** the placeholder SHALL show an error message with the diagram source code

### Requirement: Card wrapper integration
Mermaid charts SHALL be rendered inside a CardWrapper with chart type label and download button.

#### Scenario: Download SVG
- **WHEN** rendered mermaid chart has download button and user clicks it
- **THEN** the SVG SHALL be downloaded as a file
