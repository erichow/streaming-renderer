## ADDED Requirements

### Requirement: Visual style consistency
The thinking card SHALL share the same visual style (border-radius, border, spacing) as the CardWrapper component, despite being a functionally different control (`<details>` with collapse as primary action rather than toolbar-based).

#### Scenario: Style match with CardWrapper
- **WHEN** a thinking card and a CardWrapper (code/mermaid/echarts) appear in the same message
- **THEN** both SHALL use the same border-radius, border color, and padding
- **THEN** the thinking card SHALL have no toolbar (its primary action is expand/collapse via `<details>`)
