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
  /** 代码块超过此行数时显示展开/收起按钮。默认 20，设为 0 禁用折叠 */
  collapseThreshold?: number
}

export function codeHighlightPlugin(options?: CodeHighlightOptions): Plugin {
  const opts = { collapseThreshold: 20, ...options }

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
        cardType: 'code',
        content: pre,
        showCopy: true,
        collapsible: opts.collapseThreshold > 0 && code.split('\n').length > opts.collapseThreshold,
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
