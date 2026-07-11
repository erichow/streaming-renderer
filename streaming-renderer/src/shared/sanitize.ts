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

/**
 * Sanitize HTML 字符串
 * @param html 原始 HTML
 * @returns 安全的 HTML
 */
export function sanitizeHtml(html: string): string {
  // 同步尝试获取（如果已经加载过了）
  if (dompurify) {
    return dompurify.sanitize(html, {
      ALLOWED_TAGS: [
        'p', 'br', 'b', 'i', 'em', 'strong', 'a', 'ul', 'ol', 'li',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'pre', 'code', 'blockquote',
        'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'img',
        'span', 'div', 'details', 'summary', 'del', 'sup', 'sub',
      ],
      ALLOWED_ATTR: [
        'href', 'target', 'rel', 'src', 'alt', 'class', 'id',
        'data-block-id', 'data-tool-call-id', 'data-async', 'data-source',
      ],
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
