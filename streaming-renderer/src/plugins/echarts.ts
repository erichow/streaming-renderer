/**
 * echarts.ts — ECharts 图表异步渲染器插件
 *
 * 依赖 echarts，optional peerDependency。
 * 检测 ```echarts fence 块，解析 JSON option 后渲染图表，
 * 输出由 CardWrapper 包裹。
 */

import type { Plugin, Block } from '../types'
import { createCardWrapper } from '../shared/card-wrapper'

export interface EChartsPluginOptions {
  theme?: string
}

export function echartsPlugin(options?: EChartsPluginOptions): Plugin {
  const opts = { theme: undefined as string | undefined, ...options }

  return {
    type: 'echarts',

    async render(block: Block): Promise<HTMLElement> {
      const placeholder = document.createElement('div')
      placeholder.textContent = '⏳ 渲染 ECharts 图表...'
      placeholder.className = 'sr-echarts-loading'

      try {
        // 校验 JSON
        let option: any
        try {
          option = JSON.parse(block.source)
        } catch {
          throw new Error('Invalid JSON option for ECharts')
        }

        const echarts = await import('echarts')

        // 创建容器
        const chartContainer = document.createElement('div')
        chartContainer.style.width = '100%'
        chartContainer.style.height = '400px'

        // 包裹成卡片（先返回，图表后续 init）
        const card = createCardWrapper({
          label: 'echarts',
          content: chartContainer,
          showDownload: true,
          downloadContent: () => chartContainer.querySelector('canvas')?.toDataURL('image/png') || '',
        })

        // 延迟初始化（需要等 DOM 插入后才能获取尺寸）
        requestAnimationFrame(() => {
          if (!chartContainer.isConnected) return
          const mod = echarts as any
          const chart = mod.init(chartContainer, opts.theme)
          chart.setOption(option)
          // 响应式
          const resize = () => chart.resize()
          window.addEventListener('resize', resize)
          // 清理
          const observer = new MutationObserver(() => {
            if (!chartContainer.isConnected) {
              chart.dispose()
              window.removeEventListener('resize', resize)
              observer.disconnect()
            }
          })
          observer.observe(chartContainer, { childList: true })
        })

        return card
      } catch (err) {
        console.error('[ECharts] Render failed:', err)
        const errorDiv = document.createElement('div')
        errorDiv.className = 'sr-echarts-error'
        errorDiv.innerHTML = `<p>⚠️ 图表渲染失败: ${(err as Error).message}</p><pre>${escapeHtml(block.source)}</pre>`
        return createCardWrapper({
          label: 'echarts (error)',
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
