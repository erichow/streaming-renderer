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
- **THEN** a placeholder SHALL be shown in the DOM following the placeholder-strategy spec
- **THEN** the placeholder SHALL be wrapped in a CardWrapper with title "Mermaid" and disabled toolbar buttons
- **THEN** the placeholder SHALL be sized using mermaid height estimation (see placeholder-strategy spec)
- **THEN** subsequent text blocks SHALL continue rendering without waiting

#### Scenario: SVG replacement with cross-fade
- **WHEN** mermaid.render() completes
- **THEN** the placeholder-to-SVG replacement SHALL use CSS opacity cross-fade (see placeholder-strategy spec)
- **THEN** the rendered SVG SHALL be inserted into the CardWrapper content area
- **THEN** the toolbar buttons SHALL become enabled

#### Scenario: Render error handling
- **WHEN** mermaid.render() fails (syntax error, unsupported diagram)
- **THEN** the placeholder SHALL show an error message with the diagram source code

#### Scenario: XSS filtering
- **WHEN** mermaid source code contains `<script`, `<iframe`, or `onerror=` payloads
- **THEN** the source SHALL be sanitized to remove or escape dangerous tags before passing to mermaid.render()
- **THEN** mermaid SHALL be initialized with `htmlLabels: false` so labels render as SVG `<text>` / `<tspan>` (not `<foreignObject>` whose XHTML namespace content DOMPurify strips)
- **THEN** the resulting SVG SHALL pass through DOMPurify before DOM insertion
- **THEN** DOMPurify SHALL be called with SVG tags (`svg`, `g`, `path`, `rect`, `circle`, `text`, …) and SVG attributes (`viewBox`, `fill`, `stroke`, `d`, …) in the allowlist so the SVG markup is preserved

### Requirement: Card wrapper integration
Mermaid charts SHALL be rendered inside a CardWrapper with chart type label and download button.

#### Scenario: Download SVG
- **WHEN** rendered mermaid chart has download button and user clicks it
- **THEN** the SVG SHALL be downloaded as a file
