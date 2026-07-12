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
      try {
        // 校验 JSON
        let option: any
        try {
          option = JSON.parse(block.source)
        } catch {
          throw new Error('Invalid JSON option for ECharts')
        }

        const echarts = await import('echarts')

        // 创建容器，初始化前显示加载状态
        const chartContainer = document.createElement('div')
        chartContainer.style.width = '100%'
        chartContainer.style.height = '400px'
        chartContainer.textContent = '⏳ 加载图表...'
        chartContainer.style.display = 'flex'
        chartContainer.style.alignItems = 'center'
        chartContainer.style.justifyContent = 'center'
        chartContainer.style.color = '#999'

        // 包裹成卡片
        const card = createCardWrapper({
          label: 'echarts',
          cardType: 'echarts',
          content: chartContainer,
          showDownload: true,
          downloadContent: () => chartContainer.querySelector('canvas')?.toDataURL('image/png') || '',
        })

        // 返回卡片后，DomController 会通过 .then() 微任务将其插入 DOM。
        // 下一个 rAF 触发时卡片已在 DOM 中，此时初始化图表。
        // 轮询 isConnected 直到插入，设置上限防止 abort 后永久等待。
        let retries = 0
        const MAX_RETRIES = 50 // ~800ms at 60fps
        const initChart = () => {
          if (!chartContainer.isConnected) {
            if (++retries < MAX_RETRIES) {
              requestAnimationFrame(initChart)
            } else {
              console.warn('[ECharts] Chart container never inserted into DOM, giving up')
            }
            return
          }

          // 清除加载状态
          chartContainer.textContent = ''
          chartContainer.style.display = ''
          chartContainer.style.alignItems = ''
          chartContainer.style.justifyContent = ''
          chartContainer.style.color = ''

          try {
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
          } catch (err) {
            console.error('[ECharts] Chart init failed:', err)
            chartContainer.textContent = '⚠️ 图表渲染失败'
            chartContainer.style.color = '#d32f2f'
          }
        }

        // rAF 在 .then() 微任务之后触发，此时卡片已插入 DOM
        requestAnimationFrame(initChart)

        return card
      } catch (err) {
        console.error('[ECharts] Render failed:', err)
        const errorDiv = document.createElement('div')
        errorDiv.className = 'sr-echarts-error'
        errorDiv.innerHTML = `<p>⚠️ 图表渲染失败: ${(err as Error).message}</p><pre>${escapeHtml(block.source)}</pre>`
        return createCardWrapper({
          label: 'echarts (error)',
          cardType: 'echarts',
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
