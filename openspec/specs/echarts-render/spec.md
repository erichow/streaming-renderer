## MODIFIED Requirements

### Requirement: Async ECharts rendering — placeholder updated
*(Placeholder scenario expanded to reference placeholder-strategy + CardWrapper)*

#### Scenario: Chart rendering
- **WHEN** valid ECharts option JSON is parsed
- **THEN** echarts.init().setOption() SHALL be called
- **THEN** a placeholder SHALL be shown during rendering following the placeholder-strategy spec
- **THEN** the placeholder SHALL be wrapped in a CardWrapper with title "ECharts" and disabled toolbar buttons
- **THEN** the placeholder SHALL be sized using ECharts height estimation (see placeholder-strategy spec)

#### Scenario: Canvas replacement with cross-fade
- **WHEN** echarts rendering completes
- **THEN** the placeholder-to-canvas replacement SHALL use CSS opacity cross-fade (see placeholder-strategy spec)
- **THEN** the toolbar buttons SHALL become enabled
