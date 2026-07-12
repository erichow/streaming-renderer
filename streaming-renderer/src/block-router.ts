/**
 * block-router.ts — 按 block type 分发到对应渲染器插件
 */

import type { Block, Plugin } from './types'
import { generateBlockId } from './shared/block-id'

export class BlockRouter {
  private plugins = new Map<Block['type'], Plugin>()
  /** 按 type 存储的插件配置（来自 new StreamingRenderer({ pluginConfig })） */
  private pluginConfig: Record<string, Record<string, unknown>> = {}

  /** 设置插件配置 */
  setPluginConfig(config: Record<string, Record<string, unknown>>): void {
    this.pluginConfig = config
  }

  /** 注册一个插件 */
  register(plugin: Plugin): void {
    if (this.plugins.has(plugin.type)) {
      console.warn(`[BlockRouter] Plugin type "${plugin.type}" already registered, overwriting`)
    }
    this.plugins.set(plugin.type, plugin)
  }

  /** 批量注册插件 */
  registerAll(plugins: Plugin[]): void {
    for (const p of plugins) this.register(p)
  }

  /** 检查某类型是否有注册插件 */
  has(type: Block['type']): boolean {
    return this.plugins.has(type)
  }

  /** 路由一个 block：分配 ID → 找到对应渲染器 → 渲染 */
  async route(block: Block): Promise<HTMLElement | null> {
    // 分配稳定的 block-id（如果是空的才分配）
    if (!block.id) {
      block.id = generateBlockId(block.source, block.type)
    }

    const plugin = this.plugins.get(block.type)
    if (!plugin) {
      console.warn(`[BlockRouter] No plugin registered for type "${block.type}"`)
      return null
    }

    try {
      const el = await plugin.render(block, this.pluginConfig[block.type])
      return el
    } catch (err) {
      console.error(`[BlockRouter] Error rendering block type "${block.type}":`, err)
      return null
    }
  }

  /** 更新已有元素的内容（对流式 block） */
  update(block: Block, el: HTMLElement): void {
    const plugin = this.plugins.get(block.type)
    if (plugin?.update) {
      plugin.update(el, block, this.pluginConfig[block.type])
    }
  }

  reset(): void {
    // 插件本身不需要重置，但可以在这里扩展
  }
}
