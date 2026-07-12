## ADDED Requirements

### Requirement: Multi-source block ordering
The system SHALL insert blocks into the DOM in the exact order they arrive at the BlockRouter, regardless of source.

#### Scenario: SSE and message-list interleaving
- **WHEN** a tool_result arrives via injectMessage() after an SSE mermaid block was already placed
- **THEN** the tool_result SHALL be inserted after the mermaid placeholder
- **THEN** subsequent SSE content blocks SHALL be inserted after the tool_result

#### Scenario: Order preserved across async completion
- **WHEN** a mermaid placeholder was inserted at position N and its async render completes later
- **THEN** the SVG replacement SHALL remain at position N
- **THEN** any blocks inserted after position N SHALL NOT shift position

## MODIFIED Requirements

### Requirement: Stream abort via AbortController
*(Replaces original "Stream abort and cleanup")*

The system SHALL use an AbortController per streaming generation to cancel all pending async rendering and clean up on abort signal.

#### Scenario: AbortController per generation
- **WHEN** a new streaming generation begins
- **THEN** a new AbortController SHALL be created
- **THEN** all async render tasks (mermaid/echarts) SHALL receive the AbortController's signal

#### Scenario: Abort during async rendering
- **WHEN** stop() / error / finish triggers controller.abort()
- **THEN** each async render task SHALL catch the AbortError and cancel immediately
- **THEN** placedholders for aborted blocks SHALL be removed from the DOM
- **NOTE**: `mermaid.render()` does not natively accept AbortSignal; the system SHALL use a `Promise.race` wrapper against an abort Promise to achieve cancellation

#### Scenario: Abort discards incomplete blocks
- **WHEN** the abort signal is received
- **THEN** any unclosed blocks still in the parser buffer SHALL be discarded
- **THEN** the block-id map SHALL be cleared

#### Scenario: Reset creates new AbortController
- **WHEN** reset() is called
- **THEN** the old AbortController SHALL be aborted
- **THEN** a fresh AbortController SHALL be created for the next generation
