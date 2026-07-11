/**
 * block-id.ts — 基于内容起始位置的稳定 block ID 生成
 *
 * 规则：取内容的第一个换行符之前的文本的前 32 个字符的 MD5-like hash，
 * 保证同一段内容每次产出同样的 block-id。
 */

let counter = 0

/** 简单的字符串 hash（不依赖 crypto API，纯数字输出） */
function hash(str: string): string {
  let h = 0
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0
  }
  return (h >>> 0).toString(36)
}

/**
 * 基于内容生成稳定的 block-id
 * @param source 块的内容文本
 * @param type 块类型（用于防止不同类型的内容碰撞）
 */
export function generateBlockId(source: string, type: string): string {
  const head = source.slice(0, 64).trim()
  // 空内容用自增计数器 fallback
  if (!head) return `${type}-${++counter}`
  return `${type}-${hash(head)}`
}

/** 重置计数器（reset 时用） */
export function resetBlockIdCounter(): void {
  counter = 0
}
