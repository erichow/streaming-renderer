/**
 * dom-controller.ts — data-block-id 驱动的增量 DOM 管理
 *
 * 职责：
 * - 维护 Map<blockId, HTMLElement>
 * - 新 block → appendChild
 * - 已有 block 内容变化 → 更新
 * - 已有 block 内容不变 → 跳过（去重）
 * - 异步 block 先 CardWrapper 占位符、后 cross-fade 替换
 * - AbortController 驱动取消
 */

import type { Block } from './types'
import { createCardWrapper } from './shared/card-wrapper'
import { estimateHeight } from './shared/placeholder-strategy'

export interface PendingAsync {
  blockId: string
  promise: Promise<HTMLElement>
  placeholder: HTMLElement
}

export class DomController {
  private container: HTMLElement
  private elements = new Map<string, HTMLElement>()
  /** 维护 block 的顺序 */
  private order: string[] = []
  private pendingAsync: Map<string, PendingAsync> = new Map()

  constructor(container: HTMLElement) {
    this.container = container
  }

  /** 添加或更新一个同步渲染的 block */
  addOrUpdate(block: Block, element: HTMLElement): HTMLElement {
    const existing = this.elements.get(block.id)
    if (existing) {
      // block 已存在：更新内容
      existing.innerHTML = element.innerHTML
      return existing
    }

    // 新 block：标记并插入
    element.dataset.blockId = block.id
    this.elements.set(block.id, element)
    this.order.push(block.id)
    this.container.appendChild(element)
    return element
  }

  /** 插入一个异步 block 的 CardWrapper 占位符 */
  insertPlaceholder(block: Block): HTMLElement {
    // 检查是否已有该 block-id 的占位符（去重）
    const existing = this.elements.get(block.id)
    if (existing) {
      return existing
    }

    const blockType = block.type as 'mermaid' | 'echarts'
    const label = blockType === 'mermaid' ? 'mermaid' : 'echarts'
    const estimatedHeight = estimateHeight(blockType, block.source)

    // skeleton 占位内容 — 高度必须匹配 estimatedHeight，否则 card body 下半截透白
    const skeleton = document.createElement('div')
    skeleton.className = 'sr-skeleton'
    skeleton.style.height = `${estimatedHeight}px`
    skeleton.innerHTML = '<div class="sr-skeleton-shimmer"></div>'

    const card = createCardWrapper({
      label,
      cardType: blockType,
      content: skeleton,
      showDownload: true,
      downloadContent: () => '',
      placeholder: true,
      estimatedHeight,
    })
    card.dataset.blockId = block.id
    card.dataset.async = 'pending'

    this.elements.set(block.id, card)
    this.order.push(block.id)
    this.container.appendChild(card)
    return card
  }

  /**
   * 注册一个异步渲染任务。
   * 使用 AbortSignal + Promise.race 实现取消；
   * 完成后直接替换 placeholder 元素（含 fade-in 过渡）。
   */
  registerAsync(block: Block, renderPromise: Promise<HTMLElement>, signal?: AbortSignal): void {
    const placeholder = this.insertPlaceholder(block)

    const pending: PendingAsync = {
      blockId: block.id,
      promise: renderPromise,
      placeholder,
    }
    this.pendingAsync.set(block.id, pending)

    // Promise.race: 如果 signal 先 abort，渲染 Promise 被 AbortError 覆盖
    const racedPromise = signal
      ? Promise.race([
          renderPromise,
          new Promise<never>((_, reject) => {
            if (signal.aborted) {
              reject(new DOMException('Aborted', 'AbortError'))
            } else {
              signal.addEventListener('abort', () => {
                reject(new DOMException('Aborted', 'AbortError'))
              }, { once: true })
            }
          }),
        ])
      : renderPromise

    racedPromise
      .then((el) => {
        this.pendingAsync.delete(block.id)

        // fade-in class：渲染内容以 opacity 过渡进场
        el.classList.add('sr-async-fade-in')
        el.dataset.blockId = block.id

        // 用渲染结果直接替换占位符
        if (placeholder.parentNode) {
          placeholder.parentNode.replaceChild(el, placeholder)
        } else {
          this.container.appendChild(el)
        }

        // 更新 map
        this.elements.set(block.id, el)
        this.markRendered(block, el)
      })
      .catch((err) => {
        this.pendingAsync.delete(block.id)
        if (err instanceof DOMException && err.name === 'AbortError') {
          return
        }
        console.error(`[DomController] Async render failed for block "${block.id}":`, err)
        // 显示错误状态
        const errorDiv = document.createElement('div')
        errorDiv.className = 'sr-async-placeholder sr-error'
        errorDiv.textContent = `[渲染失败: ${block.type}]`
        placeholder.parentNode?.replaceChild(errorDiv, placeholder)
        this.elements.set(block.id, errorDiv)
      })
  }

  /** 检查指定 block 是否已有进行中的异步渲染 */
  hasPending(blockId: string): boolean {
    return this.pendingAsync.has(blockId)
  }

  /** 检查 block 是否需要更新（内容是否变化） */
  needsUpdate(block: Block): boolean {
    const existing = this.elements.get(block.id)
    if (!existing) return true
    // 用 source 判断内容是否变化
    return existing.dataset.source !== block.source
  }

  /** 标记 source 已渲染（用于去重判断） */
  markRendered(block: Block, el: HTMLElement): void {
    el.dataset.source = block.source
  }

  /** 中止所有进行中的异步渲染并清理 */
  abort(): void {
    // 移除所有未替换的占位符
    for (const [id, el] of this.elements) {
      if (el.dataset.async === 'pending' && el.parentNode) {
        el.remove()
        this.elements.delete(id)
      }
    }
    this.pendingAsync.clear()

    // 清空顺序中对应的条目
    this.order = this.order.filter((id) => this.elements.has(id))
  }

  /** 重置（新对话） */
  reset(): void {
    this.abort()
    this.container.innerHTML = ''
    this.elements.clear()
    this.order = []
  }

  /** 获取某个 block 对应的 DOM 元素 */
  getElement(blockId: string): HTMLElement | undefined {
    return this.elements.get(blockId)
  }

  /** 从 DOM 中移除指定 block（用于全量重解析后的孤儿元素清理） */
  removeElement(blockId: string): void {
    const el = this.elements.get(blockId)
    if (!el) return
    if (el.parentNode) {
      el.remove()
    }
    this.elements.delete(blockId)
    this.order = this.order.filter((id) => id !== blockId)
  }

  /** 按 data-tool-call-id 更新 tool_call 卡片的状态图标为 ✅ */
  updateToolCallStatus(toolCallId: string): void {
    const el = this.container.querySelector(`[data-tool-call-id="${toolCallId}"]`) as HTMLElement | null
    if (!el) return
    const status = el.querySelector('.sr-tool-call-status') as HTMLElement | null
    if (status) {
      status.textContent = '✅'
      status.dataset.status = 'complete'
    }
  }

  /** 获取当前所有 block 的顺序 */
  getOrder(): string[] {
    return [...this.order]
  }
}
