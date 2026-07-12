/**
 * card-wrapper.ts — Code / Mermaid / ECharts 共享卡片容器
 *
 * 提供标题栏（语言/图表类型标签）、工具栏（复制/下载/展开收起）、内容区。
 */

export interface CardWrapperOptions {
  /** 卡片类型标签（显示在标题栏），如 "javascript"、"mermaid"、"echarts" */
  label: string
  /** 卡片类型标识（设置 data-card-type 属性），如 "code"、"mermaid"、"echarts" */
  cardType?: string
  /** 内容元素 */
  content: HTMLElement
  /** 是否显示复制按钮 */
  showCopy?: boolean
  /** 是否显示下载按钮 */
  showDownload?: boolean
  /** 下载内容的获取函数 */
  downloadContent?: () => string
  /** 是否可折叠 */
  collapsible?: boolean
  /** 是否为占位状态（工具栏按钮禁用、内容区显示 skeleton） */
  placeholder?: boolean
  /** 占位状态下的预估高度（CSS min-height），仅 placeholder=true 时有效 */
  estimatedHeight?: number
}

export function createCardWrapper(opts: CardWrapperOptions): HTMLElement {
  const card = document.createElement('div')
  card.className = 'sr-card'
  if (opts.cardType) {
    card.dataset.cardType = opts.cardType
  }

  const isPlaceholder = opts.placeholder === true

  // ── 标题栏 ──
  const header = document.createElement('div')
  header.className = 'sr-card-header'

  const label = document.createElement('span')
  label.className = 'sr-card-label'
  label.textContent = opts.label
  header.appendChild(label)

  // ── 工具栏 ──
  const toolbar = document.createElement('div')
  toolbar.className = 'sr-card-toolbar'

  if (opts.showCopy) {
    const copyBtn = document.createElement('button')
    copyBtn.className = 'sr-card-btn'
    copyBtn.textContent = '📋'
    copyBtn.title = '复制'
    if (isPlaceholder) {
      copyBtn.disabled = true
      copyBtn.style.opacity = '0.4'
    } else {
      copyBtn.addEventListener('click', () => {
        const text = opts.content.textContent || ''
        navigator.clipboard.writeText(text).catch(() => {})
        copyBtn.textContent = '✅'
        setTimeout(() => { copyBtn.textContent = '📋' }, 1500)
      })
    }
    toolbar.appendChild(copyBtn)
  }

  if (opts.showDownload && opts.downloadContent) {
    const downloadBtn = document.createElement('button')
    downloadBtn.className = 'sr-card-btn'
    downloadBtn.textContent = '⬇️'
    downloadBtn.title = '下载'
    if (isPlaceholder) {
      downloadBtn.disabled = true
      downloadBtn.style.opacity = '0.4'
    } else {
      downloadBtn.addEventListener('click', () => {
        const content = opts.downloadContent!()

        // data URL（如图片 canvas.toDataURL）→ 直接设为 href，MIME 类型保持原样
        if (content.startsWith('data:')) {
          const mimeMatch = content.match(/^data:([^;]+);/)
          const extMatch = mimeMatch?.[1].match(/\/(\w+)$/)
          const ext = extMatch ? extMatch[1] : 'png'
          const a = document.createElement('a')
          a.href = content
          a.download = `${opts.label}.${ext}`
          a.click()
          return
        }

        // SVG 内容 → image/svg+xml
        if (content.trimStart().startsWith('<svg')) {
          const blob = new Blob([content], { type: 'image/svg+xml' })
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = `${opts.label}.svg`
          a.click()
          URL.revokeObjectURL(url)
          return
        }

        // 纯文本内容 → Blob
        const blob = new Blob([content], { type: 'text/plain' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${opts.label}.txt`
        a.click()
        URL.revokeObjectURL(url)
      })
    }
    toolbar.appendChild(downloadBtn)
  }

  if (opts.collapsible) {
    const toggleBtn = document.createElement('button')
    toggleBtn.className = 'sr-card-btn sr-card-toggle'
    toggleBtn.textContent = '▼'
    toggleBtn.title = '展开/收起'
    if (isPlaceholder) {
      toggleBtn.disabled = true
      toggleBtn.style.opacity = '0.4'
    } else {
      let expanded = true
      toggleBtn.addEventListener('click', () => {
        expanded = !expanded
        opts.content.style.display = expanded ? '' : 'none'
        toggleBtn.textContent = expanded ? '▼' : '▶'
      })
    }
    toolbar.appendChild(toggleBtn)
  }

  header.appendChild(toolbar)
  card.appendChild(header)

  // ── 内容区 ──
  const body = document.createElement('div')
  body.className = 'sr-card-body'
  if (isPlaceholder && opts.estimatedHeight) {
    body.style.minHeight = `${opts.estimatedHeight}px`
  }
  body.appendChild(opts.content)
  card.appendChild(body)

  return card
}
