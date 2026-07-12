/** Core types for the streaming renderer */

// ─── SSE Delta ─────────────────────────────────────

/** A single SSE delta event from the AI model stream */
export interface SSEDelta {
  content?: string
  reasoning_content?: string
  tool_calls?: ToolCallDelta[]
  /** 流结束标记，如 "stop" / "tool_calls" / "length"。tool_calls 在此到达时才 flush */
  finish_reason?: string
}

export interface ToolCallDelta {
  index: number
  id?: string
  type?: 'function'
  function: {
    name?: string
    arguments: string
  }
}

// ─── Block types ────────────────────────────────────

/**
 * Block type 枚举表：
 *
 * | Block type    | Source                          | Plugin              | Sync / Async                     |
 * |-------------- |---------------------------------|---------------------|----------------------------------|
 * | `thinking`    | StreamController (reasoning)    | thinking-renderer   | Sync（内部走 Markdown 子渲染）     |
 * | `tool_call`   | StreamController (tool_calls)   | tool-call           | Sync                             |
 * | `tool_result` | injectMessage (message list)    | tool-result         | Sync                             |
 * | `markdown`    | IncrementalParser               | markdown            | Sync                             |
 * | `code`        | IncrementalParser (fence)       | code-highlight      | Sync                             |
 * | `mermaid`     | IncrementalParser (fence)       | mermaid-render      | **Async**                        |
 * | `echarts`     | IncrementalParser (fence)       | echarts-render      | **Async**                        |
 */
export type BlockType =
  | 'thinking'
  | 'tool_call'
  | 'tool_result'
  | 'markdown'
  | 'code'
  | 'mermaid'
  | 'echarts'

/** A parsed and rendered content block */
export interface Block {
  id: string
  type: BlockType
  /** Whether this block is fully assembled */
  isComplete: boolean
  /** Raw source text (for streaming updates) */
  source: string
  /** Rendered HTML or element reference */
  html?: string
  /** Extra metadata per block type */
  meta?: Record<string, unknown>
}

// ─── Plugin system ──────────────────────────────────

/** A renderer plugin */
export interface Plugin {
  /** Unique type identifier (matches BlockType) */
  type: BlockType
  /** Render a block to an HTMLElement (sync or async). Second arg is the per-type pluginConfig. */
  render(block: Block, options?: Record<string, unknown>): HTMLElement | Promise<HTMLElement>
  /** Optional: update an existing element with new block content. Third arg is the per-type pluginConfig. */
  update?(el: HTMLElement, block: Block, options?: Record<string, unknown>): void
}

// ─── Lifecycle events ───────────────────────────────

export interface LifecycleCallbacks {
  onBlockComplete?: (block: Block) => void
  onToolCall?: (toolCall: ToolCallDelta) => void
  onError?: (err: Error) => void
}

// ─── Options ────────────────────────────────────────

export interface StreamingRendererOptions {
  /** Target DOM element to render into */
  target: HTMLElement
  /** Plugins to enable */
  plugins?: Plugin[]
  /** Per-plugin configuration (nested under plugin type key). Flat top-level keys below are merged into this. */
  pluginConfig?: Record<string, Record<string, unknown>>
  // ── 平铺插件配置（会合并到 pluginConfig 中同名 key 下） ──
  markdown?: Record<string, unknown>
  codeHighlight?: Record<string, unknown>
  thinking?: Record<string, unknown>
  toolCall?: Record<string, unknown>
  toolResult?: Record<string, unknown>
  mermaid?: Record<string, unknown>
  echarts?: Record<string, unknown>
  /** Lifecycle callbacks */
  onBlockComplete?: (block: Block) => void
  onToolCall?: (toolCall: ToolCallDelta) => void
  onError?: (err: Error) => void
}

// ─── Block sequence tracking ────────────────────────

/** Tracks block ordering across multiple flush cycles */
export interface BlockSequence {
  /** Ordered block IDs */
  order: string[]
  /** Block ID → element mapping */
  elements: Map<string, HTMLElement>
}
