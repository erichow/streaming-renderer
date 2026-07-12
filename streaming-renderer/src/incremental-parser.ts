/**
 * incremental-parser.ts — 流式 Markdown 增量解析（稳定区策略）
 *
 * 每帧取完整文本，按最后一个换行符切出"稳定区"做 marked.parse()，
 * 尾部不完整行保留到下一帧。未闭合的 fence 块跳过不产出。
 *
 * Generic fence 策略：任意语言标记 fence（```javascript / ```python / ...）
 * 均路由为 code block；仅 mermaid / echarts 有特殊异步渲染处理。
 */

import { marked } from 'marked'
import type { Block } from './types'
import { generateBlockId } from './shared/block-id'

/**
 * fence 块的特殊语言标记 — 仅 mermaid/echarts 需要异步渲染。
 * 其他所有语言均通过 fallback `|| 'code'` 路由为同步代码高亮块。
 */
const FENCE_LANG_MAP: Record<string, Block['type']> = {
  mermaid: 'mermaid',
  echarts: 'echarts',
}

/** 判断文本（稳定区）是否包含未闭合的 fence */
function hasUnclosedFence(text: string): { open: boolean; lang: string; openLineIndex: number } {
  const lines = text.split('\n')
  let inFence = false
  let fenceLang = ''
  let fenceOpenLine = -1
  for (let i = 0; i < lines.length; i++) {
    const fenceMatch = lines[i].match(/^```(\w*)/)
    if (fenceMatch) {
      if (inFence) {
        inFence = false
      } else {
        inFence = true
        fenceLang = fenceMatch[1]
        fenceOpenLine = i
      }
    }
  }
  return { open: inFence, lang: fenceLang, openLineIndex: fenceOpenLine }
}

export class IncrementalParser {
  /** 上次解析的完整 block 列表（用于对比去重） */
  private lastBlocks: Block[] = []
  /** 上一次解析时 fence 是否未闭合 */
  private wasFenceOpen = false
  /** 当前未闭合 fence 的稳定 id（基于起始行号，不随内容增长变化） */
  private currentFenceId = ''
  /** 已闭合的异步 fence 的 ID 映射：generateBlockId(source) → fence-{lineNumber}，
   *  确保后续帧中同一 fence 块始终使用相同 ID，避免 incomplete/complete 阶段 ID 不一致 */
  private closedAsyncFenceIds = new Map<string, string>()
  /** 当前 fence 的语言（用于闭合时判断是否异步） */
  private currentFenceLang = ''

  /**
   * 解析完整文本，产出 block 列表。
   *
   * 稳定区策略：
   * 1. 找到最后一个 \n 作为稳定边界
   * 2. 仅对稳定区做 marked.parse()
   * 3. 尾部不完整行保留（下次 rAF 时文本已累积完整，自然包含）
   * 4. 稳定区内有未闭合 fence → 排除该 fence 及其后内容
   *
   * @param text 当前累积的完整文本（来自 StreamController.getContentBuffer()）
   */
  parse(text: string): Block[] {
    if (!text.trim()) return []

    const blocks: Block[] = []

    // ── 1. 找稳定区边界：最后一个 \n ──
    const lastNewline = text.lastIndexOf('\n')
    // 无换行 → 整段不稳定，不产出任何 block（等下帧累积）
    if (lastNewline < 0) return []

    const stableText = text.slice(0, lastNewline)
    if (!stableText.trim()) return []

    // ── 2. 检测稳定区内的未闭合 fence ──
    const fence = hasUnclosedFence(stableText)
    const safeText = fence.open && fence.openLineIndex >= 0
      ? stableText.split('\n').slice(0, fence.openLineIndex).join('\n')
      : stableText

    // ── 3. marked.parse 稳定安全区 ──
    if (safeText.trim()) {
      const rendered = marked.parse(safeText, { async: false }) as string

      const blockHtmls = this.splitHtmlBlocks(rendered)
      for (const html of blockHtmls) {
        const isCodeBlock = html.startsWith('<pre>')
        let blockType: Block['type'] = 'markdown'
        let blockSource = html

        if (isCodeBlock) {
          const langMatch = html.match(/<code class="language-(\w+)">/)
          const lang = langMatch ? langMatch[1] : ''
          // generic fence：任意 lang 默认 → code，仅 mermaid/echarts 特殊
          blockType = FENCE_LANG_MAP[lang] || 'code'
          blockSource = this.extractCodeSource(safeText, lang)
        }

        // 异步 block 优先使用已持久化的 fence-{N} ID（保证与 incomplete 阶段一致）
        let blockId = generateBlockId(blockSource, blockType)
        if (blockType === 'mermaid' || blockType === 'echarts') {
          const persistedId = this.closedAsyncFenceIds.get(blockId)
          if (persistedId) {
            blockId = persistedId
          }
        }

        const block: Block = {
          id: blockId,
          type: blockType,
          isComplete: true,
          source: blockSource,
          html,
          meta: blockType === 'code' || blockType === 'mermaid' || blockType === 'echarts'
            ? { language: this.detectLanguage(html) }
            : undefined,
        }
        blocks.push(block)
      }
    }

    // ── 4. 处理稳定区内未闭合的 fence ──
    if (fence.open) {
      // fence 内容从稳定区内的 opening line 到全文末尾（含尾部不稳定行）
      const fullLines = text.split('\n')
      const fenceContent = fullLines.slice(fence.openLineIndex).join('\n')
      const blockType = FENCE_LANG_MAP[fence.lang] || 'code'

      if (!this.wasFenceOpen) {
        this.currentFenceId = `fence-${fence.openLineIndex}`
        this.currentFenceLang = fence.lang
      }

      const block: Block = {
        id: this.currentFenceId,
        type: blockType,
        isComplete: false,
        source: fenceContent,
        meta: { language: fence.lang || undefined },
      }
      blocks.push(block)
      this.wasFenceOpen = true
    } else if (this.wasFenceOpen) {
      // fence 刚刚闭合
      for (let i = blocks.length - 1; i >= 0; i--) {
        const b = blocks[i]
        if (b.type === 'code' || b.type === 'mermaid' || b.type === 'echarts') {
          // 异步 fence：持久化 generateBlockId → fence-{N} 映射，确保后续帧 ID 一致
          if (b.type === 'mermaid' || b.type === 'echarts') {
            const genId = generateBlockId(b.source, b.type)
            this.closedAsyncFenceIds.set(genId, this.currentFenceId)
          }
          b.id = this.currentFenceId
          break
        }
      }
      this.wasFenceOpen = false
      this.currentFenceId = ''
      this.currentFenceLang = ''
    }

    this.lastBlocks = blocks
    return blocks
  }

  /** 将 marked 输出的 HTML 拆分为块级片段 */
  private splitHtmlBlocks(html: string): string[] {
    const blockTagRe = /(<(?:pre|p|blockquote|ul|ol|table|h[1-6]|hr|div)[^>]*>)/gi
    const parts: string[] = []
    let lastIndex = 0
    let match: RegExpExecArray | null

    while ((match = blockTagRe.exec(html)) !== null) {
      if (match.index > lastIndex) {
        const before = html.slice(lastIndex, match.index).trim()
        if (before) parts.push(before)
      }
      lastIndex = match.index
    }

    const remaining = html.slice(lastIndex).trim()
    if (remaining) parts.push(remaining)

    if (parts.length === 0 && html.trim()) {
      return [html.trim()]
    }

    return this.mergeTagGroups(parts)
  }

  /** 归并未闭合的标签组 */
  private mergeTagGroups(parts: string[]): string[] {
    const result: string[] = []
    let buffer = ''
    let depth = 0

    const blockOpenRe = /<(?:pre|p|blockquote|ul|ol|table|h[1-6]|div)\b/gi
    const blockCloseRe = /<\/(?:pre|p|blockquote|ul|ol|table|h[1-6]|div)>/gi

    for (const part of parts) {
      buffer += part
      const opens = (part.match(blockOpenRe) || []).length
      const closes = (part.match(blockCloseRe) || []).length
      depth += opens - closes

      if (depth <= 0 && buffer.trim()) {
        result.push(buffer.trim())
        buffer = ''
        depth = 0
      }
    }

    if (buffer.trim()) result.push(buffer.trim())
    return result
  }

  private extractCodeSource(text: string, lang: string): string {
    const re = new RegExp('```' + lang + '\\n([\\s\\S]*?)```')
    const match = text.match(re)
    return match ? match[1].trim() : text
  }

  private detectLanguage(html: string): string | undefined {
    const match = html.match(/<code class="language-(\w+)">/)
    return match ? match[1] : undefined
  }

  reset(): void {
    this.lastBlocks = []
    this.wasFenceOpen = false
    this.currentFenceId = ''
    this.currentFenceLang = ''
    this.closedAsyncFenceIds.clear()
  }
}
