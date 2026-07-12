/**
 * card-wrapper.ts — Code / Mermaid / ECharts 共享卡片容器
 *
 * 提供标题栏（语言/图表类型标签）、工具栏（复制/下载/展开收起）、内容区。
 */

export interface CardWrapperOptions {
  label: string
  content: HTMLElement
  showCopy?: boolean
  showDownload?: boolean
  downloadContent?: () => string
  collapsible?: boolean
}

export function createCardWrapper(opts: CardWrapperOptions): HTMLElement {
  const card = document.createElement('div')
  card.className = 'sr-card'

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
    copyBtn.addEventListener('click', () => {
      const text = opts.content.textContent || ''
      navigator.clipboard.writeText(text).catch(() => {})
      copyBtn.textContent = '✅'
      setTimeout(() => { copyBtn.textContent = '📋' }, 1500)
    })
    toolbar.appendChild(copyBtn)
  }

  if (opts.showDownload && opts.downloadContent) {
    const downloadBtn = document.createElement('button')
    downloadBtn.className = 'sr-card-btn'
    downloadBtn.textContent = '⬇️'
    downloadBtn.title = '下载'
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
    toolbar.appendChild(downloadBtn)
  }

  if (opts.collapsible) {
    const toggleBtn = document.createElement('button')
    toggleBtn.className = 'sr-card-btn sr-card-toggle'
    toggleBtn.textContent = '▼'
    toggleBtn.title = '展开/收起'
    let expanded = true
    toggleBtn.addEventListener('click', () => {
      expanded = !expanded
      opts.content.style.display = expanded ? '' : 'none'
      toggleBtn.textContent = expanded ? '▼' : '▶'
    })
    toolbar.appendChild(toggleBtn)
  }

  header.appendChild(toolbar)
  card.appendChild(header)

  // ── 内容区 ──
  const body = document.createElement('div')
  body.className = 'sr-card-body'
  body.appendChild(opts.content)
  card.appendChild(body)

  return card
}
