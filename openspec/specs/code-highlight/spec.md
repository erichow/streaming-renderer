# Code Highlight Specification

## Purpose
代码语法高亮插件，检测 fence 代码块并提取语言标识，使用 highlight.js 进行语法高亮，由 CardWrapper 包裹提供复制/展开收起功能。

## Requirements

### Requirement: Code fence detection and language extraction
The system SHALL detect fenced code blocks and extract the language identifier.

#### Scenario: Language detection
- **WHEN** a code fence ```javascript is encountered
- **THEN** the language SHALL be extracted as "javascript"
- **THEN** the code content SHALL be rendered with javascript syntax highlighting

#### Scenario: No language specified
- **WHEN** a code fence ``` with no language is encountered
- **THEN** code SHALL be rendered without highlighting

### Requirement: Syntax highlighting
The system SHALL use highlight.js to apply syntax highlighting to code blocks.

#### Scenario: Highlighting
- **WHEN** a language-identified code block is rendered
- **THEN** highlight.js SHALL be called to produce highlighted HTML
- **THEN** language label SHALL appear in the card header

### Requirement: Card wrapper integration
Code blocks SHALL be rendered inside a CardWrapper with copy button and language label.

#### Scenario: Copy button
- **WHEN** rendered code block has a copy button and user clicks it
- **THEN** code content SHALL be copied to clipboard

#### Scenario: Expand/collapse
- **WHEN** code block exceeds a configurable height threshold
- **THEN** a "Show more" / "Show less" toggle SHALL be provided
