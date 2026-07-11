/**
 * incremental-parser.ts — 流式 Markdown 增量解析（路线A）
 *
 * 每帧取完整文本做 marked.parse() 全量重解析，
 * 产出结构化 block 列表。未闭合的 fence 块跳过不产出。
 */

import { marked } from 'marked'
import type { Block } from './types'
import { generateBlockId } from './shared/block-id'

/** fence 块的特殊语言标记 */
const FENCE_LANG_MAP: Record<string, Block['type']> = {
  mermaid: 'mermaid',
  echarts: 'echarts',
}

/** 判断文本是否包含未闭合的 fence */
function hasUnclosedFence(text: string): { open: boolean; lang: string } {
  const lines = text.split('\n')
  let inFence = false
  let fenceLang = ''
  for (const line of lines) {
    const fenceMatch = line.match(/^```(\w*)/)
    if (fenceMatch) {
      if (inFence) {
        // 闭合 fence
        inFence = false
      } else {
        inFence = true
        fenceLang = fenceMatch[1]
      }
    }
  }
  return { open: inFence, lang: fenceLang }
}

export class IncrementalParser {
  /** 上次解析的完整 block 列表（用于对比去重） */
  private lastBlocks: Block[] = []

  /**
   * 解析完整文本，产出 block 列表
   * @param text 当前累积的完整文本
   */
  parse(text: string): Block[] {
    if (!text.trim()) return []

    const blocks: Block[] = []

    // 检测未闭合的 fence
    const fence = hasUnclosedFence(text)
    let safeText = text

    if (fence.open) {
      // 找到未闭合 fence 的开始位置，截断它
      const lines = text.split('\n')
      const openLineIndex = lines.findLastIndex((l) => l.startsWith('```'))
      if (openLineIndex >= 0) {
        // 用 fence 前的内容做解析
        safeText = lines.slice(0, openLineIndex).join('\n')
      }
    }

    // 用 marked 解析安全部分
    if (safeText.trim()) {
      const rendered = marked.parse(safeText, { async: false }) as string

      // 将 HTML 按 block 级别拆分（用块级标签分割）
      const blockHtmls = this.splitHtmlBlocks(rendered)
      for (const html of blockHtmls) {
        // 检测是否为特殊的 fence block（在 marked 输出中它们是 <pre><code>）
        const isCodeBlock = html.startsWith('<pre>')
        let blockType: Block['type'] = 'markdown'
        let blockSource = html

        if (isCodeBlock) {
          // 从 safeText 提取对应的源码
          const langMatch = html.match(/<code class="language-(\w+)">/)
          const lang = langMatch ? langMatch[1] : ''
          blockType = FENCE_LANG_MAP[lang] || 'code'
          blockSource = this.extractCodeSource(safeText, lang)
        }

        const block: Block = {
          id: generateBlockId(blockSource, blockType),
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

    // 如果有未闭合的 fence，把 fence 内的部分作为流式块输出（标记未完成）
    if (fence.open) {
      const lines = text.split('\n')
      const openLineIndex = lines.findLastIndex((l) => l.startsWith('```'))
      const fenceContent = lines.slice(openLineIndex).join('\n')
      const blockType = FENCE_LANG_MAP[fence.lang] || 'code'
      const block: Block = {
        id: generateBlockId(fenceContent, blockType),
        type: blockType,
        isComplete: false,
        source: fenceContent,
        meta: { language: fence.lang || undefined },
      }
      blocks.push(block)
    }

    this.lastBlocks = blocks
    return blocks
  }

  /** 将 marked 输出的 HTML 拆分为块级片段 */
  private splitHtmlBlocks(html: string): string[] {
    // 按 <p>, <pre>, <blockquote>, <ul>, <ol>, <table>, <h1-6> 等块级标签拆分
    const blockTagRe = /(<(?:pre|p|blockquote|ul|ol|table|h[1-6]|hr|div)[^>]*>)/gi
    const parts: string[] = []
    let lastIndex = 0
    let match: RegExpExecArray | null

    while ((match = blockTagRe.exec(html)) !== null) {
      // 如果前面有文本，加入
      if (match.index > lastIndex) {
        const before = html.slice(lastIndex, match.index).trim()
        if (before) parts.push(before)
      }
      lastIndex = match.index
    }

    // 最后一段
    const remaining = html.slice(lastIndex).trim()
    if (remaining) parts.push(remaining)

    // 如果拆分失败（没有块级标签），返回整体
    if (parts.length === 0 && html.trim()) {
      return [html.trim()]
    }

    // 按闭合标签归并
    return this.mergeTagGroups(parts)
  }

  /** 归并未闭合的标签组 */
  private mergeTagGroups(parts: string[]): string[] {
    const result: string[] = []
    let buffer = ''
    let depth = 0

    for (const part of parts) {
      buffer += part
      // 简单计数 < 和 </ 来追踪是否闭合
      const opens = (part.match(/<(?!!--)(?!\/)[a-z]/g) || []).length
      const closes = (part.match(/<\//g) || []).length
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
  }
}
