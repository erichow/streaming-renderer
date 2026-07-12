## MODIFIED Requirements

### Requirement: Async Mermaid rendering — placeholder updated
*(Placeholder scenario expanded to reference placeholder-strategy + CardWrapper)*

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

## ADDED Requirements

### Requirement: XSS filtering for mermaid source
The system SHALL sanitize mermaid source code before passing to mermaid.render().

#### Scenario: XSS filtering
- **WHEN** mermaid source code contains `<script`, `<iframe`, or `onerror=` payloads
- **THEN** the source SHALL be sanitized to remove or escape dangerous tags before passing to mermaid.render()
- **THEN** mermaid SHALL be initialized with `htmlLabels: false` to produce SVG `<text>` elements instead of `<foreignObject>` (which contains XHTML namespace content that DOMPurify strips)
- **THEN** the resulting SVG SHALL pass through DOMPurify before DOM insertion
- **THEN** DOMPurify SHALL be called with SVG tags (`svg`, `g`, `path`, `rect`, `circle`, `text`, `tspan`, …) and SVG attributes (`viewBox`, `fill`, `stroke`, `d`, `points`, …) in the allowlist so the SVG markup is preserved
