/**
 * thinking-renderer.ts — 推理/思考块渲染器插件
 *
 * 将 reasoning_content 渲染为 <details> 折叠卡片，
 * 内部内容走 Markdown 子渲染。
 */

import { marked } from 'marked'
import type { Plugin, Block } from '../types'
import { sanitizeHtml } from '../shared/sanitize'

export interface ThinkingPluginOptions {
  defaultOpen?: boolean
  title?: string
  showDuration?: boolean
}

export function thinkingPlugin(options?: ThinkingPluginOptions): Plugin {
  const opts = {
    defaultOpen: false,
    title: '思考过程',
    showDuration: true,
    ...options,
  }

  return {
    type: 'thinking',

    render(block: Block): HTMLElement {
      const details = document.createElement('details')
      details.className = 'sr-thinking'
      if (opts.defaultOpen) details.open = true

      const summary = document.createElement('summary')
      summary.className = 'sr-thinking-summary'

      // 标题 + 状态
      const label = document.createElement('span')
      label.className = 'sr-thinking-label'

      if (block.isComplete) {
        label.textContent = opts.title
        if (opts.showDuration && block.meta?.duration) {
          const duration = document.createElement('small')
          duration.className = 'sr-thinking-duration'
          duration.textContent = ` (${block.meta.duration}s)`
          label.appendChild(duration)
        }
      } else {
        label.textContent = '💭 思考中...'
      }
      summary.appendChild(label)
      details.appendChild(summary)

      // 内容区（Markdown 渲染）
      const content = document.createElement('div')
      content.className = 'sr-thinking-content'
      const raw = block.html || marked.parse(block.source, { async: false }) as string
      content.innerHTML = sanitizeHtml(raw)
      details.appendChild(content)

      return details
    },

    update(el: HTMLElement, block: Block): void {
      // 更新内容
      const content = el.querySelector('.sr-thinking-content')
      if (content) {
        const raw = block.html || marked.parse(block.source, { async: false }) as string
        content.innerHTML = sanitizeHtml(raw)
      }

      // 如果已完成，更新标题
      if (block.isComplete) {
        const label = el.querySelector('.sr-thinking-label')
        if (label) {
          label.textContent = opts.title
          if (opts.showDuration && block.meta?.duration) {
            const duration = document.createElement('small')
            duration.className = 'sr-thinking-duration'
            duration.textContent = ` (${block.meta.duration}s)`
            label.appendChild(duration)
          }
        }
      }
    },
  }
}
