/**
 * mermaid.ts — Mermaid 图表异步渲染器插件
 *
 * 依赖 mermaid，optional peerDependency。
 * 检测 ```mermaid fence 块，异步渲染为 SVG，
 * 输出由 CardWrapper 包裹。
 */

import type { Plugin, Block } from '../types'
import { createCardWrapper } from '../shared/card-wrapper'

export interface MermaidPluginOptions {
  theme?: string
}

export function mermaidPlugin(options?: MermaidPluginOptions): Plugin {
  const opts = { theme: 'default', ...options }

  return {
    type: 'mermaid',

    async render(block: Block): Promise<HTMLElement> {
      const placeholder = document.createElement('div')
      placeholder.textContent = '⏳ 渲染 Mermaid 图表...'
      placeholder.className = 'sr-mermaid-loading'

      try {
        const mermaidMod = await import('mermaid')
        const mr = (mermaidMod.default || mermaidMod) as any

        // 配置
        mr.initialize({
          theme: opts.theme,
          startOnLoad: false,
        })

        const id = `mermaid-${block.id.replace(/[^a-zA-Z0-9]/g, '-')}`
        const { svg } = await mr.render(id, block.source)

        // 渲染 SVG
        const svgContainer = document.createElement('div')
        svgContainer.innerHTML = svg
        const svgEl = svgContainer.firstElementChild as SVGElement

        return createCardWrapper({
          label: 'mermaid',
          content: svgContainer,
          showDownload: true,
          downloadContent: () => svg,
        })
      } catch (err) {
        console.error('[Mermaid] Render failed:', err)
        const errorDiv = document.createElement('div')
        errorDiv.className = 'sr-mermaid-error'
        errorDiv.innerHTML = `<p>⚠️ 图表渲染失败</p><pre>${escapeHtml(block.source)}</pre>`
        return createCardWrapper({
          label: 'mermaid (error)',
          content: errorDiv,
        })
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
