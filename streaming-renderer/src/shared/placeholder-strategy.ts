/**
 * placeholder-strategy.ts — 异步渲染块占位符策略
 *
 * 提供：
 * - 高度预估（mermaid 行数 / echarts JSON 维度 / fallback）
 * - 连续异步块防抖调度（同帧批处理 + 可选 staggered reveal）
 * - CSS cross-fade DOM 操作（两层绝对定位 + opacity 过渡）
 */

// ─── 高度预估 ────────────────────────────────────────

/**
 * 预估 mermaid 图表渲染后的高度。
 * 规则：lineCount × 90px，含 subgraph 额外 +120px，下限 200px。
 * 流程图节点通常每行 ~80-100px（含间距），subgraph 额外增加标题栏 + 内外边距。
 */
export function estimateMermaidHeight(source: string): number {
  const lineCount = (source.match(/\n/g) || []).length + 1
  const baseHeight = lineCount * 90
  const subgraphBonus = /subgraph/i.test(source) ? 120 : 0
  return Math.max(200, baseHeight + subgraphBonus)
}

/**
 * 预估 echarts 图表渲染后的高度。
 * 规则：读 JSON option 的 width/height → 无显式维度时按 chart type 区分
 * （pie/gauge 300px，其他 400px）→ JSON 解析失败 fallback 300px。
 */
export function estimateEChartsHeight(source: string): number {
  try {
    const option = JSON.parse(source)
    if (option?.height && typeof option.height === 'number') {
      return option.height
    }
    // 按 series type 推断
    const series = option?.series
    if (Array.isArray(series) && series.length > 0) {
      const firstType = series[0]?.type
      if (firstType === 'pie' || firstType === 'gauge') {
        return 300
      }
    }
    return 400
  } catch {
    return 300
  }
}

/**
 * 统一入口：根据 block type 预估渲染高度。
 */
export function estimateHeight(type: 'mermaid' | 'echarts', source: string): number {
  switch (type) {
    case 'mermaid':
      return estimateMermaidHeight(source)
    case 'echarts':
      return estimateEChartsHeight(source)
  }
}

// ─── Cross-fade DOM ──────────────────────────────────

/**
 * 创建 cross-fade 容器（position: relative，内含两层绝对定位子节点）。
 * 返回 container；调用方通过 appendChild 把 placeholder/content 放入。
 */
export function createCrossfadeContainer(blockId: string): HTMLElement {
  const container = document.createElement('div')
  container.className = 'sr-crossfade-container'
  container.dataset.blockId = blockId
  return container
}

/**
 * 在 cross-fade 容器中设置 placeholder 层。
 * @param container cross-fade 容器
 * @param placeholder 占位符元素（会被注入 container 作为第一层）
 * @param minHeight 预估高度（用于设置容器 min-height）
 */
export function setupCrossfadePlaceholder(
  container: HTMLElement,
  placeholder: HTMLElement,
  minHeight: number,
): void {
  placeholder.classList.add('sr-crossfade-placeholder')
  container.style.minHeight = `${minHeight}px`
  container.appendChild(placeholder)
}

/**
 * 执行 cross-fade 过渡：将实际内容作为第二层注入，placeholder 淡出，content 淡入。
 * 过渡完成后（200ms）自动移除 placeholder 层。
 * @param container cross-fade 容器（必须已含 placeholder 层）
 * @param content 实际渲染内容元素
 */
export function executeCrossfade(container: HTMLElement, content: HTMLElement): void {
  const placeholder = container.querySelector('.sr-crossfade-placeholder') as HTMLElement | null
  if (!placeholder) {
    // 没有 placeholder，直接替换
    container.appendChild(content)
    return
  }

  content.classList.add('sr-crossfade-content')
  container.appendChild(content)

  // 下一帧触发过渡（避免同步添加类名被合并）
  requestAnimationFrame(() => {
    placeholder.style.opacity = '0'
    content.style.opacity = '1'

    // 过渡结束后清理 placeholder
    const onTransitionEnd = (e: TransitionEvent) => {
      if (e.propertyName === 'opacity' && e.target === placeholder) {
        placeholder.removeEventListener('transitionend', onTransitionEnd)
        if (placeholder.parentNode) {
          placeholder.remove()
        }
      }
    }
    placeholder.addEventListener('transitionend', onTransitionEnd)

    // 兜底：250ms 后强制清理（防止 transitionend 不触发）
    setTimeout(() => {
      if (placeholder.parentNode) {
        placeholder.removeEventListener('transitionend', onTransitionEnd)
        placeholder.remove()
      }
    }, 250)
  })
}

// ─── 连续异步块防抖调度器 ──────────────────────────────

export interface SchedulerOptions {
  /** 可选的最小占位符展示时长（ms），默认 0 不启用 */
  minPlaceholderDuration?: number
  /** 是否启用 staggered reveal（多个块依次淡入），默认 false */
  staggeredReveal?: boolean
  /** stagger 间隔（ms），默认 50 */
  staggerInterval?: number
}

/**
 * 异步渲染调度器：批量收集同帧完成的渲染结果，统一执行 cross-fade。
 * 防止多个异步块快速连续完成时出现视觉闪烁。
 */
export class AsyncRenderScheduler {
  private pending: Array<{
    container: HTMLElement
    content: HTMLElement
    readyTime: number
  }> = []
  private rafId: number | null = null
  private options: Required<SchedulerOptions>
  private destroyed = false

  constructor(options: SchedulerOptions = {}) {
    this.options = {
      minPlaceholderDuration: options.minPlaceholderDuration ?? 0,
      staggeredReveal: options.staggeredReveal ?? true,
      staggerInterval: options.staggerInterval ?? 50,
    }
  }

  /**
   * 调度一个 cross-fade 替换。
   * 多次调用会被收集到同一帧批量执行。
   */
  schedule(container: HTMLElement, content: HTMLElement): void {
    if (this.destroyed) return
    this.pending.push({
      container,
      content,
      readyTime: performance.now(),
    })
    this.scheduleBatch()
  }

  /** 销毁调度器，取消所有待处理的替换 */
  destroy(): void {
    this.destroyed = true
    this.pending = []
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
  }

  // ─── private ──────────────────────────────────────

  private scheduleBatch(): void {
    if (this.rafId !== null) return
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null
      this.flushBatch()
    })
  }

  private flushBatch(): void {
    if (this.destroyed || this.pending.length === 0) return

    const batch = this.pending
    this.pending = []

    const minDuration = this.options.minPlaceholderDuration
    const staggered = this.options.staggeredReveal && batch.length > 1
    const staggerMs = this.options.staggerInterval

    for (let i = 0; i < batch.length; i++) {
      const { container, content, readyTime } = batch[i]

      if (minDuration > 0) {
        const elapsed = performance.now() - readyTime
        const remaining = minDuration - elapsed
        if (remaining > 0) {
          // 占位符展示不足 minDuration，延迟替换
          setTimeout(() => {
            if (!this.destroyed) {
              executeCrossfade(container, content)
            }
          }, remaining)
          continue
        }
      }

      if (staggered) {
        setTimeout(() => {
          if (!this.destroyed) {
            executeCrossfade(container, content)
          }
        }, i * staggerMs)
      } else {
        executeCrossfade(container, content)
      }
    }
  }
}
