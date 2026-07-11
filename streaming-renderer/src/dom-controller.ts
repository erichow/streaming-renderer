/**
 * dom-controller.ts — data-block-id 驱动的增量 DOM 管理
 *
 * 职责：
 * - 维护 Map<blockId, HTMLElement>
 * - 新 block → appendChild
 * - 已有 block 内容变化 → 更新
 * - 已有 block 内容不变 → 跳过（去重）
 * - 异步 block 先占位符、后替换
 * - abort 清理
 */

import type { Block } from './types'

export interface PendingAsync {
  blockId: string
  promise: Promise<HTMLElement>
  placeholder: HTMLElement
  aborted: boolean
}

export class DomController {
  private container: HTMLElement
  private elements = new Map<string, HTMLElement>()
  /** 维护 block 的顺序 */
  private order: string[] = []
  private pendingAsync: PendingAsync[] = []
  private aborted = false

  constructor(container: HTMLElement) {
    this.container = container
  }

  /** 添加或更新一个同步渲染的 block */
  addOrUpdate(block: Block, element: HTMLElement): HTMLElement {
    if (this.aborted) return element

    const existing = this.elements.get(block.id)
    if (existing) {
      // block 已存在：更新内容
      existing.innerHTML = element.innerHTML
      // 同步 data-block-id 等属性
      return existing
    }

    // 新 block：标记并插入
    element.dataset.blockId = block.id
    this.elements.set(block.id, element)
    this.order.push(block.id)
    this.container.appendChild(element)
    return element
  }

  /** 插入一个异步 block 的占位符 */
  insertPlaceholder(block: Block): HTMLElement {
    if (this.aborted) {
      return document.createElement('div')
    }

    // 检查是否已有该 block-id 的占位符（去重）
    const existing = this.elements.get(block.id)
    if (existing) {
      return existing
    }

    const placeholder = document.createElement('div')
    placeholder.dataset.blockId = block.id
    placeholder.dataset.async = 'pending'
    placeholder.className = 'sr-async-placeholder'
    placeholder.textContent = this.getPlaceholderText(block.type)

    this.elements.set(block.id, placeholder)
    this.order.push(block.id)
    this.container.appendChild(placeholder)
    return placeholder
  }

  /** 注册一个异步渲染任务，完成后替换占位符 */
  registerAsync(block: Block, renderPromise: Promise<HTMLElement>): void {
    if (this.aborted) return

    const placeholder = this.insertPlaceholder(block)
    const pending: PendingAsync = {
      blockId: block.id,
      promise: renderPromise,
      placeholder,
      aborted: false,
    }
    this.pendingAsync.push(pending)

    renderPromise
      .then((el) => {
        if (pending.aborted || this.aborted) {
          // 已被中止，丢弃
          return
        }
        el.dataset.blockId = block.id
        // 替换占位符
        if (placeholder.parentNode) {
          placeholder.parentNode.replaceChild(el, placeholder)
        }
        this.elements.set(block.id, el)
      })
      .catch((err) => {
        if (pending.aborted || this.aborted) return
        console.error(`[DomController] Async render failed for block "${block.id}":`, err)
        // 显示错误状态
        placeholder.textContent = `[渲染失败: ${block.type}]`
        placeholder.className = 'sr-async-placeholder sr-error'
      })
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
    this.aborted = true
    for (const p of this.pendingAsync) {
      p.aborted = true
    }
    this.pendingAsync = []

    // 移除未替换的占位符
    for (const [id, el] of this.elements) {
      if (el.dataset.async === 'pending' && el.parentNode) {
        el.remove()
        this.elements.delete(id)
      }
    }

    // 清空顺序中对应的条目
    this.order = this.order.filter((id) => this.elements.has(id))
  }

  /** 重置（新对话） */
  reset(): void {
    this.abort()
    this.container.innerHTML = ''
    this.elements.clear()
    this.order = []
    this.aborted = false
  }

  /** 获取某个 block 对应的 DOM 元素 */
  getElement(blockId: string): HTMLElement | undefined {
    return this.elements.get(blockId)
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

  private getPlaceholderText(type: string): string {
    switch (type) {
      case 'mermaid':
        return '⏳ 加载图表中...'
      case 'echarts':
        return '⏳ 加载图表中...'
      default:
        return '⏳ 加载中...'
    }
  }
}
