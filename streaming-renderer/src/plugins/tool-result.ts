/**
 * tool-result.ts — 工具结果渲染器插件
 *
 * 按结果类型自适应：Markdown 文本 / JSON（格式化高亮）/ 纯文本。
 * 通过 data-tool-call-id 与调用块关联。
 */

import { marked } from 'marked'
import type { Plugin, Block } from '../types'
import { sanitizeHtml } from '../shared/sanitize'

function isJson(str: string): boolean {
  const trimmed = str.trim()
  return (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
         (trimmed.startsWith('[') && trimmed.endsWith(']'))
}

export function toolResultPlugin(): Plugin {
  return {
    type: 'tool_result',

    async render(block: Block): Promise<HTMLElement> {
      const toolCallId = (block.meta?.toolCallId as string) || ''
      const content = block.source

      const card = document.createElement('div')
      card.className = 'sr-tool-result'
      if (toolCallId) {
        card.dataset.toolCallId = toolCallId
      }

      const label = document.createElement('div')
      label.className = 'sr-tool-result-label'
      label.textContent = '工具结果'
      card.appendChild(label)

      const body = document.createElement('div')
      body.className = 'sr-tool-result-body'

      if (isJson(content)) {
        const pre = document.createElement('pre')
        pre.className = 'sr-tool-result-json'
        const formatted = (() => {
          try { return JSON.stringify(JSON.parse(content), null, 2) }
          catch { return content }
        })()

        // 尝试使用 highlight.js 做 JSON 语法高亮（optional peerDependency）
        try {
          const hljs = await import('highlight.js')
          const hl = (hljs.default || hljs) as any
          pre.innerHTML = hl.highlight(formatted, { language: 'json' }).value
        } catch {
          // highlight.js 未安装或高亮失败，回退到纯文本
          pre.textContent = formatted
        }
        body.appendChild(pre)
      } else if (content.includes('\n') || content.includes('#')) {
        const html = marked.parse(content, { async: false }) as string
        body.innerHTML = sanitizeHtml(html)
      } else {
        body.textContent = content
      }

      card.appendChild(body)
      return card
    },

    update(_el: HTMLElement, _block: Block): void {
      // 工具结果一般不更新，保持现状
    },
  }
}
