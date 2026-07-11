# Markdown Render Specification

## Purpose
Markdown 富文本渲染插件，使用 marked 库将文本转换为 HTML，经 DOMPurify 安全过滤后插入 DOM，并支持流式追加更新。

## Requirements

### Requirement: Markdown to HTML conversion
The system SHALL convert Markdown text to HTML using the marked library.

#### Scenario: Basic markdown rendering
- **WHEN** a text block containing "## Title\n\nHello" arrives
- **THEN** rendered HTML SHALL contain `<h2>Title</h2>` and `<p>Hello</p>`

#### Scenario: GFM table rendering
- **WHEN** a text block containing a GFM table arrives
- **THEN** rendered HTML SHALL contain valid `<table>` markup

### Requirement: Sanitization
All HTML output from Markdown rendering SHALL pass through DOMPurify before DOM insertion.

#### Scenario: XSS prevention
- **WHEN** input contains `<script>alert('xss')</script>`
- **THEN** the script tag SHALL be removed from the output

### Requirement: Streaming text update
The system SHALL update the last text block's content as new text arrives.

#### Scenario: Appending to last block
- **WHEN** new text extends the last incomplete paragraph
- **THEN** the last text block's DOM content SHALL be updated without creating a new block
