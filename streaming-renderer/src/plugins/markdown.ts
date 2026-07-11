/**
 * markdown.ts — Markdown 渲染器插件
 *
 * 依赖 marked + DOMPurify，均为 optional peerDependency。
 */

import { marked } from 'marked'
import type { Plugin, Block } from '../types'
import { sanitizeHtml } from '../shared/sanitize'

export interface MarkdownPluginOptions {
  breaks?: boolean
  gfm?: boolean
}

export function markdownPlugin(options?: MarkdownPluginOptions): Plugin {
  const opts = options || {}

  // 配置 marked
  marked.setOptions({
    breaks: opts.breaks ?? true,
    gfm: opts.gfm ?? true,
  })

  return {
    type: 'markdown',

    render(block: Block): HTMLElement {
      const wrapper = document.createElement('div')
      wrapper.className = 'sr-markdown'

      const raw = block.html || marked.parse(block.source, { async: false }) as string
      wrapper.innerHTML = sanitizeHtml(raw)

      return wrapper
    },

    update(el: HTMLElement, block: Block): void {
      const raw = block.html || marked.parse(block.source, { async: false }) as string
      el.innerHTML = sanitizeHtml(raw)
    },
  }
}
