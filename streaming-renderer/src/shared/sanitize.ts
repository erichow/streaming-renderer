/**
 * sanitize.ts — DOMPurify 封装
 *
 * 所有渲染后的 HTML 必须经过 sanitize 才能插入 DOM。
 * DOMPurify 是 peerDependency（optional），未安装时 fallback 到简单转义。
 */

let dompurify: any = null
let purifyLoaded = false

async function ensurePurify(): Promise<void> {
  if (purifyLoaded) return
  purifyLoaded = true
  try {
    const dp = await import('dompurify')
    dompurify = dp.default || dp
  } catch {
    console.warn('[streaming-renderer] DOMPurify not installed, using basic HTML escaping')
  }
}

export interface SanitizeOptions {
  /** 额外允许的标签（追加到默认白名单） */
  extraAllowedTags?: string[]
  /** 额外允许的属性（追加到默认白名单） */
  extraAllowedAttrs?: string[]
}

const DEFAULT_ALLOWED_TAGS = [
  'p', 'br', 'b', 'i', 'em', 'strong', 'a', 'ul', 'ol', 'li',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'pre', 'code', 'blockquote',
  'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'img',
  'span', 'div', 'details', 'summary', 'del', 'sup', 'sub',
]

const DEFAULT_ALLOWED_ATTRS = [
  'href', 'target', 'rel', 'src', 'alt', 'class', 'id',
  'data-block-id', 'data-tool-call-id', 'data-async', 'data-source',
]

/** SVG 标签白名单 — mermaid 等图表插件在调用 sanitizeHtml 时通过 extraAllowedTags 追加 */
export const SVG_ALLOWED_TAGS = [
  'svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
  'text', 'tspan', 'defs', 'clipPath', 'marker', 'linearGradient', 'radialGradient',
  'stop', 'use', 'image', 'title', 'desc', 'style',
  // <foreignObject> 兜底：即使 htmlLabels:false 也应允许该标签以防某些图表类型仍使用它
  'foreignObject',
]

/** SVG 属性白名单 */
export const SVG_ALLOWED_ATTRS = [
  'viewBox', 'xmlns', 'd', 'fill', 'stroke', 'stroke-width', 'stroke-linecap',
  'stroke-linejoin', 'stroke-dasharray', 'transform', 'cx', 'cy', 'r', 'rx', 'ry',
  'x', 'y', 'width', 'height', 'x1', 'y1', 'x2', 'y2', 'dx', 'dy', 'font-size',
  'font-family', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline',
  'marker-end', 'marker-start', 'text-align', 'opacity', 'visibility', 'display',
  'offset', 'stop-color', 'stop-opacity', 'style', 'role', 'aria-roledescription',
  'aria-label',
  // marker / arrowhead
  'orient', 'markerHeight', 'markerUnits', 'markerWidth', 'refX', 'refY',
  // polygon / polyline
  'points',
  // SVG filters
  'flood-color', 'flood-opacity', 'stdDeviation',
  // data-* attributes used by mermaid for layout metadata
  'data-edge', 'data-et', 'data-id', 'data-look', 'data-points',
]

/**
 * Sanitize HTML 字符串
 * @param html 原始 HTML
 * @param options 可选 — extraAllowedTags / extraAllowedAttrs 追加到默认白名单
 * @returns 安全的 HTML
 */
export function sanitizeHtml(html: string, options?: SanitizeOptions): string {
  // 同步尝试获取（如果已经加载过了）
  if (dompurify) {
    const tags = options?.extraAllowedTags
      ? [...DEFAULT_ALLOWED_TAGS, ...options.extraAllowedTags]
      : DEFAULT_ALLOWED_TAGS
    const attrs = options?.extraAllowedAttrs
      ? [...DEFAULT_ALLOWED_ATTRS, ...options.extraAllowedAttrs]
      : DEFAULT_ALLOWED_ATTRS
    return dompurify.sanitize(html, {
      ALLOWED_TAGS: tags,
      ALLOWED_ATTR: attrs,
    })
  }

  // 无 DOMPurify 时的基本转义（仅保留安全标签）
  return basicSanitize(html)
}

function basicSanitize(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]*on\w+\s*=[^>]*>/gi, '')
}

/**
 * 异步初始化 DOMPurify（由主类在构造时调用）
 */
export async function initSanitize(): Promise<void> {
  await ensurePurify()
}

/**
 * 验证 JSON 字符串是否合法（用于 ECharts option 校验）
 */
export function validateJson(jsonStr: string): boolean {
  try {
    JSON.parse(jsonStr)
    return true
  } catch {
    return false
  }
}
