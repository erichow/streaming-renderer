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
  /** 当前 parser 产出的 block id 集合（用于全量重解析后清理孤儿元素） */
  private parserBlockIds = new Set<string>()
  /** 当前生成轮次的 AbortController（每轮/每次 reset 重建） */
  private abortController: AbortController

  constructor(options: StreamingRendererOptions) {
    this.options = options
    this.router = new BlockRouter()
    this.dom = new DomController(options.target)
    this.parser = new IncrementalParser()
    this.abortController = new AbortController()

    this.controller = new StreamController((blocks) => {
      this.handleFlush(blocks)
    })

    // 异步加载 DOMPurify，后续 sanitizeHtml 自动使用
    initSanitize().catch(() => {})

    // 合并平铺配置到 pluginConfig（兼容设计文档 API：{ markdown: {...}, codeHighlight: {...} }）
    const flatKeys = ['markdown', 'codeHighlight', 'thinking', 'toolCall', 'toolResult', 'mermaid', 'echarts']
    const flatConfig: Record<string, Record<string, unknown>> = {}
    for (const key of flatKeys) {
      const val = (options as unknown as Record<string, unknown>)[key]
      if (val && typeof val === 'object') {
        flatConfig[key] = val as Record<string, unknown>
      }
    }
    if (Object.keys(flatConfig).length > 0) {
      options.pluginConfig = { ...flatConfig, ...options.pluginConfig }
    }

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

  /** 注入非流式消息（tool_result / user / assistant） */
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
    } else if (message.role === 'user' || message.role === 'assistant') {
      // 将 user/assistant 消息作为 markdown block 渲染
      const block: Block = {
        id: '',
        type: 'markdown',
        isComplete: true,
        source: message.content,
      }

      this.renderBlock(block).catch((err) => {
        this.options.onError?.(err)
      })
    }
  }

  /** 中止当前流式传输，清理进行中的异步渲染和未闭合半成品 block */
  stop(): void {
    if (this.destroyed) return
    this.controller.stop()
    // 触发 AbortController → 所有 Promise.race 的异步渲染被取消
    this.abortController.abort()
    this.dom.abort()
    // 重建 AbortController 供下一次使用
    this.abortController = new AbortController()
  }

  /** 强制消费缓冲 */
  flush(): void {
    if (this.destroyed) return
    this.controller.flush()
  }

  /** 重置（新对话） */
  reset(): void {
    if (this.destroyed) return
    this.abortController.abort()
    this.abortController = new AbortController()
    this.controller.reset()
    this.parser.reset()
    this.dom.reset()
    resetBlockIdCounter()
    this.parserBlockIds.clear()
  }

  /** 销毁实例 */
  destroy(): void {
    this.destroyed = true
    this.abortController.abort()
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

        // 全量重解析：追踪新 block id，清理已不存在的旧 block
        const newIds = new Set<string>()
        for (const pb of parsedBlocks) {
          await this.renderBlock(pb)
          newIds.add(pb.id)
        }
        for (const oldId of this.parserBlockIds) {
          if (!newIds.has(oldId)) {
            this.dom.removeElement(oldId)
          }
        }
        this.parserBlockIds = newIds
      } else {
        await this.renderBlock(block)
      }
    }
  }

  private async renderBlock(block: Block): Promise<void> {
    const isAsync = block.type === 'mermaid' || block.type === 'echarts'

    if (isAsync) {
      // 未完成的异步 block：插入占位符（骨架屏），等 fence 闭合后再渲染
      if (!block.isComplete) {
        this.dom.insertPlaceholder(block)
        return
      }

      // 避免重复渲染：如果已有进行中的异步渲染，跳过
      if (this.dom.hasPending(block.id)) return

      // 已完成且内容未变 → 跳过重绘
      if (!this.dom.needsUpdate(block)) return

      // 渲染（AbortSignal 用于 Promise.race 取消）
      const signal = this.abortController.signal
      const renderPromise = this.router.route(block).then((el) => {
        if (!el) throw new Error(`Failed to render block type "${block.type}"`)
        return el
      })

      // 注册异步任务（含 cross-fade + 防抖）
      this.dom.registerAsync(block, renderPromise, signal)

      // 完成后触发 onBlockComplete
      renderPromise
        .then(() => {
          this.options.onBlockComplete?.(block)
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return
          this.options.onError?.(err)
        })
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
