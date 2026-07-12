/**
 * mermaid.ts — Mermaid 图表异步渲染器插件
 *
 * 依赖 mermaid，optional peerDependency。
 * 检测 ```mermaid fence 块，异步渲染为 SVG，
 * 输出由 CardWrapper 包裹。
 */

import type { Plugin, Block } from '../types'
import { createCardWrapper } from '../shared/card-wrapper'
import { sanitizeHtml, SVG_ALLOWED_TAGS, SVG_ALLOWED_ATTRS } from '../shared/sanitize'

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

      // 安全校验：拒绝含 <script / <iframe / onerror= 等危险标签的输入
      if (/<script\b|<iframe\b|on\w+\s*=/i.test(block.source)) {
        const errorDiv = document.createElement('div')
        errorDiv.className = 'sr-mermaid-error'
        errorDiv.innerHTML = `<p>⚠️ 图表内容包含不安全标签，已拒绝渲染</p>`
        return createCardWrapper({ label: 'mermaid (blocked)', cardType: 'mermaid', content: errorDiv })
      }

      try {
        const mermaidMod = await import('mermaid')
        const mr = (mermaidMod.default || mermaidMod) as any

        // 配置
        mr.initialize({
          theme: opts.theme,
          startOnLoad: false,
          securityLevel: 'strict',
          // 禁用 HTML 标签，让 mermaid 使用 SVG <text> 元素代替 <foreignObject>。
          // <foreignObject> 内的 XHTML 命名空间元素会被 DOMPurify 剥离，
          // 而 <text> + <tspan> 已包含在 sanitize 白名单中。
          htmlLabels: false,
        })

        const id = `mermaid-${block.id.replace(/[^a-zA-Z0-9]/g, '-')}`
        const { svg } = await mr.render(id, block.source)

        // 渲染 SVG，经过 DOMPurify 清理
        const svgContainer = document.createElement('div')
        svgContainer.innerHTML = sanitizeHtml(svg, {
          extraAllowedTags: SVG_ALLOWED_TAGS,
          extraAllowedAttrs: SVG_ALLOWED_ATTRS,
        })

        return createCardWrapper({
          label: 'mermaid',
          cardType: 'mermaid',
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
          cardType: 'mermaid',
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
