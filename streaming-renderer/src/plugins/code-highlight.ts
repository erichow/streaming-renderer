/**
 * code-highlight.ts — 代码高亮渲染器插件
 *
 * 依赖 highlight.js，optional peerDependency。
 * 代码块由 CardWrapper 包裹，含语言标签 + 复制按钮。
 */

import hljs from 'highlight.js'
import type { Plugin, Block } from '../types'
import { createCardWrapper } from '../shared/card-wrapper'

export interface CodeHighlightOptions {
  theme?: string
}

export function codeHighlightPlugin(options?: CodeHighlightOptions): Plugin {
  return {
    type: 'code',

    render(block: Block): HTMLElement {
      const lang = (block.meta?.language as string) || ''
      const code = block.source

      let highlighted: string
      try {
        if (lang && hljs.getLanguage(lang)) {
          highlighted = hljs.highlight(code, { language: lang }).value
        } else {
          highlighted = hljs.highlightAuto(code).value
        }
      } catch {
        highlighted = escapeHtml(code)
      }

      const pre = document.createElement('pre')
      const codeEl = document.createElement('code')
      codeEl.className = lang ? `language-${lang}` : ''
      codeEl.innerHTML = highlighted
      pre.appendChild(codeEl)

      return createCardWrapper({
        label: lang || 'code',
        content: pre,
        showCopy: true,
        collapsible: code.split('\n').length > 20,
      })
    },

    update(el: HTMLElement, block: Block): void {
      // CardWrapper 结构不变，只更新 pre 内容
      const body = el.querySelector('.sr-card-body')
      if (!body) return

      const lang = (block.meta?.language as string) || ''
      let highlighted: string
      try {
        if (lang && hljs.getLanguage(lang)) {
          highlighted = hljs.highlight(block.source, { language: lang }).value
        } else {
          highlighted = hljs.highlightAuto(block.source).value
        }
      } catch {
        highlighted = escapeHtml(block.source)
      }

      const codeEl = body.querySelector('code')
      if (codeEl) {
        codeEl.innerHTML = highlighted
      }
    },
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
