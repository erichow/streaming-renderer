/**
 * stream-controller.ts — SSE 协议解析 + 三路缓冲
 *
 * 职责：
 * - 接收 SSE delta 事件
 * - 拆分 content / reasoning_content / tool_calls 三路缓冲
 * - rAF 触发时 flush 所有积压
 * - 产出 Block 列表交给后续管道
 */

import type { SSEDelta, ToolCallDelta, Block } from './types'

/** 工具调用聚合过程中的临时结构 */
interface PendingToolCall {
  id: string | undefined
  name: string
  args: string
}

export class StreamController {
  // 三路缓冲区
  private contentBuf = ''
  private reasoningBuf = ''
  /** tool_calls 按 index 聚合 */
  private toolCallBuf = new Map<number, PendingToolCall>()
  /** 当前对话轮次（自增，reset 不清零，用于 thinking block id 去重） */
  private turnIndex = 0
  /** 标记当前是否在推理阶段 */
  private reasoningActive = false
  /** 推理开始时间戳（ms），用于计算耗时 */
  private reasoningStartTime = 0
  /** 是否已有首个 content delta 到达（用于 flush reasoning） */
  private contentStarted = false

  /** 外部传入的 flush 回调 */
  private onFlush: (blocks: Block[]) => void
  private rafId: number | null = null
  private pendingFlush = false

  constructor(onFlush: (blocks: Block[]) => void) {
    this.onFlush = onFlush
  }

  /** 喂入一个 SSE delta */
  push(delta: SSEDelta): void {
    // 1. reasoning_content
    if (delta.reasoning_content) {
      if (!this.reasoningActive) {
        // 推理阶段开始，记录起始时间
        this.reasoningStartTime = performance.now()
      }
      this.reasoningBuf += delta.reasoning_content
      this.reasoningActive = true
      if (!this.contentStarted) {
        // 仍在推理阶段，不产生 thinking block 的完整 flush，
        // 但触发 rAF 让外面知道有更新
        this.scheduleFlush()
      }
      return
    }

    // 2. content
    if (delta.content) {
      if (this.reasoningActive && !this.contentStarted) {
        // reasoning → content 切换：flush reasoning 为 thinking block
        this.flushReasoning()
        this.reasoningActive = false
      }
      this.contentBuf += delta.content
      this.contentStarted = true
      this.scheduleFlush()
    }

    // 3. tool_calls — 累积参数，等 finish_reason 到达再统一 flush
    if (delta.tool_calls && delta.tool_calls.length > 0) {
      for (const tc of delta.tool_calls) {
        this.accumulateToolCall(tc)
      }
    }

    // 4. finish_reason — 流结束，flush 所有已累积的 tool_calls
    if (delta.finish_reason) {
      this.flushToolCalls(/* isComplete */ true)
    }
  }

  /** 强制立即消费所有缓冲 */
  flush(): void {
    const blocks: Block[] = []

    // flush 尚在推理阶段的内容（仅在推理 active 时产出，避免完成后重复推送）
    if (this.reasoningActive && this.reasoningBuf) {
      blocks.push(this.makeThinkingBlock(this.reasoningBuf, false))
    }

    // flush content
    if (this.contentBuf) {
      // content 文本交给 IncrementalParser，这里只是透传
      // 实际是在主类中把 contentBuf 传给 parser
      blocks.push({
        id: '', // 由 parser 重新分配
        type: 'markdown',
        isComplete: false,
        source: this.contentBuf,
      })
    }

    if (blocks.length > 0) {
      this.onFlush(blocks)
    }
    // 注意：不在此处清空 contentBuf / reasoningBuf，
    // contentBuf 需保留全量文本给 IncrementalParser 做"全量解析、增量渲染"；
    // reasoningBuf 由 flushReasoning() 在 content 到达时清空。
  }

  /** 中止当前流式传输（取消 rAF，不清空缓冲，不重置状态） */
  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
    this.pendingFlush = false
  }

  /** 重置所有状态（新对话） */
  reset(): void {
    this.clearTextBuffers()
    this.toolCallBuf.clear()
    this.reasoningActive = false
    this.reasoningStartTime = 0
    this.contentStarted = false
    this.stop()
    this.turnIndex++
  }

  /** 获取当前 content buffer 内容（给 IncrementalParser 用） */
  getContentBuffer(): string {
    return this.contentBuf
  }

  // ─── private ──────────────────────────────────────

  private scheduleFlush(): void {
    if (this.pendingFlush) return
    this.pendingFlush = true
    this.rafId = requestAnimationFrame(() => {
      this.pendingFlush = false
      this.flush()
    })
  }

  private flushReasoning(): void {
    if (!this.reasoningBuf) return
    const block = this.makeThinkingBlock(this.reasoningBuf, true)
    this.onFlush([block])
    this.reasoningBuf = ''
  }

  private makeThinkingBlock(text: string, isComplete: boolean): Block {
    return {
      id: `thinking-${this.turnIndex}`, // 带轮次的 id，避免多轮历史中 thinking block 意外覆盖
      type: 'thinking',
      isComplete,
      source: text,
      meta: {
        duration: isComplete ? this.getReasoningDuration() : undefined,
      },
    }
  }

  private getReasoningDuration(): number {
    if (!this.reasoningStartTime) return 0
    // 返回秒数，保留一位小数
    return Math.round((performance.now() - this.reasoningStartTime) / 100) / 10
  }

  private accumulateToolCall(delta: ToolCallDelta): void {
    const existing = this.toolCallBuf.get(delta.index) || {
      id: delta.id,
      name: delta.function.name || '',
      args: '',
    }
    if (delta.function.name) existing.name = delta.function.name
    if (delta.function.arguments) existing.args += delta.function.arguments
    if (delta.id) existing.id = delta.id
    this.toolCallBuf.set(delta.index, existing)
  }

  private flushToolCalls(isComplete = false): void {
    const blocks: Block[] = []
    // 按 index 排序产出
    const indices = [...this.toolCallBuf.keys()].sort((a, b) => a - b)
    for (const index of indices) {
      const tc = this.toolCallBuf.get(index)!
      blocks.push({
        id: '', // 由 router 分配
        type: 'tool_call',
        isComplete,
        source: JSON.stringify({ name: tc.name, arguments: tc.args }),
        meta: {
          toolCallId: tc.id,
          name: tc.name,
          arguments: tc.args,
          index,
        },
      })
    }
    if (blocks.length > 0) {
      this.onFlush(blocks)
    }
    // 清空已产出的缓冲，避免下次 flush 重复产出
    this.toolCallBuf.clear()
  }

  private clearTextBuffers(): void {
    this.contentBuf = ''
    this.reasoningBuf = ''
  }
}
