/**
 * tool-call.ts — 工具调用卡片渲染器插件
 *
 * 展示工具名 + 参数（短参数内联、长参数折叠），带状态图标。
 *
 * 安全策略：arguments 严格使用 textContent 渲染，绝无 eval/Function/innerHTML。
 */

import type { Plugin, Block } from '../types'
import { sanitizeHtml } from '../shared/sanitize'

export interface ToolCallPluginOptions {
  maxArgsPreview?: number
  autoCollapseArgs?: boolean
}

export function toolCallPlugin(options?: ToolCallPluginOptions): Plugin {
  const opts = {
    maxArgsPreview: 100,
    autoCollapseArgs: true,
    ...options,
  }

  return {
    type: 'tool_call',

    render(block: Block): HTMLElement {
      const name = (block.meta?.name as string) || 'unknown'
      const args = (block.meta?.arguments as string) || '{}'
      const toolCallId = (block.meta?.toolCallId as string) || ''

      const card = document.createElement('div')
      card.className = 'sr-tool-call'
      card.dataset.toolCallId = toolCallId

      // 标题行：状态图标 + 工具名
      const header = document.createElement('div')
      header.className = 'sr-tool-call-header'

      const statusIcon = document.createElement('span')
      statusIcon.className = 'sr-tool-call-status'
      statusIcon.textContent = '🔧'
      statusIcon.dataset.status = 'pending'
      header.appendChild(statusIcon)

      const nameEl = document.createElement('span')
      nameEl.className = 'sr-tool-call-name'
      nameEl.textContent = name
      header.appendChild(nameEl)

      card.appendChild(header)

      // 参数区
      const argsDiv = document.createElement('div')
      argsDiv.className = 'sr-tool-call-args'

      let formattedArgs: string
      try {
        formattedArgs = JSON.stringify(JSON.parse(args), null, 2)
      } catch {
        formattedArgs = args
      }

      if (opts.autoCollapseArgs && formattedArgs.length > opts.maxArgsPreview) {
        // 短预览
        const preview = document.createElement('pre')
        preview.className = 'sr-tool-call-args-preview'
        preview.textContent = formattedArgs.slice(0, opts.maxArgsPreview) + '...'
        argsDiv.appendChild(preview)

        // 展开按钮
        const toggle = document.createElement('button')
        toggle.className = 'sr-card-btn'
        toggle.textContent = '展开参数'
        let expanded = false
        toggle.addEventListener('click', () => {
          expanded = !expanded
          if (expanded) {
            preview.textContent = formattedArgs
            toggle.textContent = '收起参数'
          } else {
            preview.textContent = formattedArgs.slice(0, opts.maxArgsPreview) + '...'
            toggle.textContent = '展开参数'
          }
        })
        argsDiv.appendChild(toggle)
      } else {
        const pre = document.createElement('pre')
        pre.textContent = formattedArgs
        argsDiv.appendChild(pre)
      }

      card.appendChild(argsDiv)
      return card
    },

    update(el: HTMLElement, block: Block): void {
      // 更新状态图标
      if (block.isComplete) {
        const status = el.querySelector('.sr-tool-call-status') as HTMLElement
        if (status) {
          status.textContent = '✅'
          status.dataset.status = 'complete'
        }
      }
    },
  }
}
