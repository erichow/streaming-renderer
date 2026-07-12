/**
 * index.ts — StreamingRenderer 主入口
 *
 * 整合所有模块，提供对外 API。
 *
 * 用法：
 *   const renderer = new StreamingRenderer({ target: document.getElementById('chat') })
 *   renderer.use(markdownPlugin())
 *   renderer.use(thinkingPlugin())
 *   renderer.handleSSEEvent({ content: '你好' })
 *   renderer.injectMessage({ role: 'tool', tool_call_id: '...', content: '...' })
 *   renderer.destroy()
 */

import type { SSEDelta, Block, Plugin, StreamingRendererOptions } from './types'
import { StreamController } from './stream-controller'
import { IncrementalParser } from './incremental-parser'
import { BlockRouter } from './block-router'
import { DomController } from './dom-controller'
import { resetBlockIdCounter } from './shared/block-id'
import { initSanitize } from './shared/sanitize'

export type { SSEDelta, Block, Plugin, StreamingRendererOptions } from './types'
export { markdownPlugin } from './plugins/markdown'
export { codeHighlightPlugin } from './plugins/code-highlight'
export { thinkingPlugin } from './plugins/thinking-renderer'
export { toolCallPlugin } from './plugins/tool-call'
export { toolResultPlugin } from './plugins/tool-result'
export { mermaidPlugin } from './plugins/mermaid'
export { echartsPlugin } from './plugins/echarts'

export class StreamingRenderer {
  private controller: StreamController
  private parser: IncrementalParser
  private router: BlockRouter
  private dom: DomController
  private options: StreamingRendererOptions
  private destroyed = false

  constructor(options: StreamingRendererOptions) {
    this.options = options
    this.router = new BlockRouter()
    this.dom = new DomController(options.target)
    this.parser = new IncrementalParser()

    this.controller = new StreamController((blocks) => {
      this.handleFlush(blocks)
    })

    // 异步加载 DOMPurify，后续 sanitizeHtml 自动使用
    initSanitize().catch(() => {})

    // 透传插件配置
    if (options.pluginConfig) {
      this.router.setPluginConfig(options.pluginConfig)
    }

    // 注册初始插件
    if (options.plugins) {
      this.router.registerAll(options.plugins)
    }
  }

  /** 注册一个插件 */
  use(plugin: Plugin): this {
    this.router.register(plugin)
    return this
  }

  /** 喂入一个 SSE delta */
  handleSSEEvent(delta: SSEDelta): void {
    if (this.destroyed) return
    this.controller.push(delta)
  }

  /** 注入非流式消息（如 tool_result） */
  injectMessage(message: { role: string; tool_call_id?: string; content: string }): void {
    if (this.destroyed) return

    if (message.role === 'tool' && message.tool_call_id) {
      // 先更新对应 tool_call 卡片状态为 ✅
      this.dom.updateToolCallStatus(message.tool_call_id)

      const block: Block = {
        id: '',
        type: 'tool_result',
        isComplete: true,
        source: message.content,
        meta: { toolCallId: message.tool_call_id },
      }

      this.renderBlock(block).catch((err) => {
        this.options.onError?.(err)
      })
    }
  }

  /** 强制消费缓冲 */
  flush(): void {
    if (this.destroyed) return
    this.controller.flush()
  }

  /** 重置（新对话） */
  reset(): void {
    if (this.destroyed) return
    this.controller.reset()
    this.parser.reset()
    this.dom.reset()
    resetBlockIdCounter()
  }

  /** 销毁实例 */
  destroy(): void {
    this.destroyed = true
    this.reset()
    this.router.reset()
  }

  // ─── private ──────────────────────────────────────

  private async handleFlush(blocks: Block[]): Promise<void> {
    for (const block of blocks) {
      if (block.type === 'tool_call') {
        // 触发 onToolCall 生命周期回调
        this.options.onToolCall?.({
          index: (block.meta?.index as number) ?? 0,
          id: (block.meta?.toolCallId as string) || undefined,
          type: 'function',
          function: {
            name: (block.meta?.name as string) || undefined,
            arguments: (block.meta?.arguments as string) || '',
          },
        })
      }

      if (block.type === 'markdown') {
        // 交给 IncrementalParser 解析
        const text = this.controller.getContentBuffer()
        const parsedBlocks = this.parser.parse(text)
        for (const pb of parsedBlocks) {
          await this.renderBlock(pb)
        }
      } else {
        await this.renderBlock(block)
      }
    }
  }

  private async renderBlock(block: Block): Promise<void> {
    const isAsync = block.type === 'mermaid' || block.type === 'echarts'

    if (isAsync) {
      // 异步渲染：先占位符
      this.dom.insertPlaceholder(block)

      // 渲染
      const renderPromise = this.router.route(block).then((el) => {
        if (!el) throw new Error(`Failed to render block type "${block.type}"`)
        return el
      })

      // 注册异步任务
      this.dom.registerAsync(block, renderPromise)
      renderPromise.catch((err) => this.options.onError?.(err))
    } else {
      // 同步渲染
      const existingEl = this.dom.getElement(block.id)

      if (existingEl && this.dom.needsUpdate(block)) {
        // 已有 block → 通过插件的 update() 增量更新（更高效）
        this.router.update(block, existingEl)
        this.dom.markRendered(block, existingEl)
        this.options.onBlockComplete?.(block)
        return
      }

      // 新 block → 全量渲染
      const el = await this.router.route(block)
      if (!el) return

      this.dom.addOrUpdate(block, el)
      this.dom.markRendered(block, el)
      this.options.onBlockComplete?.(block)
    }
  }
}
