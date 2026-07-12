## Context

为 AI 聊天应用设计的纯 JS 流式渲染引擎。当前 AI 模型的 SSE 输出包含多种内容类型（普通 Markdown、代码、图表、推理过程、工具调用），需要在 token 逐个到达的流式场景中实时增量渲染，而非等待完整响应后一次性渲染。

现有方案（完整 Markdown 渲染器）面对流式输入时存在闪烁、全量重解析性能差、不支持 AI 特色内容（推理块/工具调用）等问题。

### 核心挑战

| 挑战 | 说明 |
|------|------|
| 流式输入按 token 渲染 | 模型输出逐 token 流式到达，引擎必须实时增量渲染 UI。子问题：① 块级语法不完整（fence/表格未闭合时直接解析会闪烁）；② 增量渲染性能（每 token 全量解析 + DOM 更新不可行） |
| 异构内容生命周期 | 文本/代码/Mermaid/ECharts/推理/工具调用的渲染时机和代价各不相同 |
| 多来源 block 混合排序 | reasoning_content / tool_calls / content 三类数据源需按到达顺序交织插入 DOM |
| 安全性 | 模型输出可能包含 XSS |
| 流中断与资源清理 | 用户中止时需清理进行中的异步渲染和未闭合 block |

## Goals / Non-Goals

**Goals:**
- 纯 TypeScript 库，无框架依赖，嵌入任何页面（`<script>` 或 ESM import）
- 支持普通 Markdown、代码高亮、Mermaid 图表、ECharts 图表、推理块、工具调用、工具结果的流式渲染
- rAF 驱动消费，避免每 token 卡顿
- block-id 手动管理 DOM 增量更新，不用 morphdom 等第三方 diff 库
- 插件架构，核心零依赖，渲染器按需加载
- 稳定的外部 API（StreamingRenderer 类 + handleSSEEvent / injectMessage / stop / flush / reset / destroy）
- 所有渲染 HTML 经 DOMPurify 安全过滤

**Non-Goals:**
- 不做框架特定封装（不提供 React/Vue/Svelte 组件——用户可以自己封装）
- 不处理 SSE 传输层（用户自行建立 EventSource / fetch 连接，引擎只处理 delta 对象）
- 不处理数学公式（KaTeX 留作后续扩展）
- 不做服务端渲染（纯浏览器端库）

## Decisions

### 1. 语言：TypeScript

**选择**：TypeScript，发布附带 `.d.ts`

- API 的 options 对象有大量可选字段，TS 类型提示极大提升使用体验
- 插件接口需要强类型约束以保证正确性
- 纯 JS + JSDoc 也能达到类似效果，但 TS 更严谨

### 2. DOM 更新策略：block-id 手动管理（不使用 morphdom）

**选择**：为每个 block 分配稳定的 `data-block-id`，维护 `Map<blockId, HTMLElement>`，增量追加/更新。

- 流式渲染是 append-heavy 场景（>95% 操作是追加新内容到末尾），不需要通用 DOM diff
- 手动管理比 morphdom 更轻量（零额外依赖）、更可控、更易调试
- 只有两种情况需要操作 DOM：(1) 追加新 block → `appendChild` (2) 更新最后一个正在流出的 block → `textContent` / `innerHTML` 替换

### 3. 依赖管理：插件架构

**选择**：核心零依赖，所有渲染器以插件形式按需加载。

- 不同嵌入场景依赖差异大：有人只要 Markdown，有人要全套图表
- 重型依赖（mermaid ~500KB、echarts ~1MB）不应成为核心包的代价
- 插件接口统一注册，核心通过 BlockRouter 按 type 分发

### 4. 增量解析策略：路线A（全量解析 + block 级别增量 patch）

**选择**：每帧取 TextBuffer 中内容做 `marked.parse()` 全量重解析，产出完整 block 列表，DOM Controller 按 block-id 做增量 patch。

- 实现简单，正确性容易保证（不维护复杂的状态机）
- 性能足够：marked 解析 10KB Markdown 文本 < 1ms，rAF 帧间隔 16ms 内完全可承受
- 路线B（行级状态机）作为后续优化方向，当前不需要

### 5. 节流策略：requestAnimationFrame

**选择**：每次 rAF 触发时一次性消费 buffer 中所有积压，不设固定 throttle 间隔。

- rAF 自动匹配显示器刷新率（~60fps），后台 tab 自动降频
- 不像 setTimeout throttle 在后台 tab 仍会频繁触发
- 每次只做一次解析 + 一次 DOM 批量更新

### 6. 构建格式：ESM + CJS

**选择**：输出 ESM（`import` 引用）和 CJS（`require` 引用），不输出 IIFE/UMD。

- ESM 是现代浏览器和 bundler 的标准格式（`<script type="module">` + CDN import map 即可浏览器端使用）
- CJS 覆盖 Node.js 场景
- IIFE/UMD 会强制 esbuild 内联动态 `import()`（如 mermaid ~500KB、echarts ~1MB），产物体积过大（12MB+），不实用

## Architecture

### 分层架构

```
L1: StreamController
    ┌─────────────────────────────────────────┐
    │ content buffer │ reasoning buffer │ tool_calls buffer │
    └────────┬──────────┬───────────┬─────────┘
             │          │           │
    ┌────────▼──────────▼───────────▼─────────┐
L2: │        IncrementalParser                │
    │   marked.parse() → block[]              │
    └────────────────────┬────────────────────┘
                         │
    ┌────────────────────▼────────────────────┐
L3: │           BlockRouter                   │
    │   按 block.type 分发到对应插件           │
    └──┬────┬────┬────┬────┬────┬────┬────┬───┘
       │    │    │    │    │    │    │    │
       ▼    ▼    ▼    ▼    ▼    ▼    ▼    ▼
L4:  md  code mermaid echarts think tool_call tool_result
       │    │    │    │    │    │    │    │
       └────┴────┴────┴────┴────┴────┴────┴────┐
                                               │
L5: ┌──────────────────────────────────────────▼────┐
    │              DOM Controller                    │
    │  Map<blockId, HTMLElement>  │  data-block-id    │
    │  appendChild / replaceChild │  abort 清理       │
    └─────────────────────────────────────────────────┘
```

### 数据流

```
SSE: reasoning_content → [ThinkingBuffer]   → thinking block  → Router → DOM
SSE: tool_calls        → [ToolCallBuffer]   → tool_call block → Router → DOM
SSE: content           → [TextBuffer]       → rAF → IncrementalParser
                       → markdown / code / mermaid / echarts blocks → Router → DOM
消息列表: tool_result   → tool_result block  → Router → DOM (通过 data-tool-call-id 关联)
```

### API 设计

```ts
const renderer = new StreamingRenderer({
  target: document.getElementById('chat'),
  plugins: ['markdown', 'code-highlight', 'mermaid', 'thinking', 'tool-call'],
  markdown:     { breaks: true, gfm: true },
  codeHighlight: { theme: 'github-dark' },
  thinking:     { defaultOpen: false, showDuration: true },
  toolCall:     { autoCollapseArgs: true },
  onError:      (err) => console.error(err),
})

renderer.handleSSEEvent(delta)    // { content?: string, reasoning_content?: string, tool_calls?: [] }
renderer.injectMessage(message)   // { role: "tool", tool_call_id: "...", content: "..." }
renderer.stop()                   // 中止流式传输，清理异步渲染和占位符
renderer.flush()                  // 强制消费缓冲
renderer.reset()                  // 重置（下一轮对话）
renderer.destroy()                // 销毁实例
```

### 目录结构

```
streaming-renderer/
├── package.json
├── tsconfig.json
├── src/
│   ├── index.ts                   # StreamingRenderer 主类
│   ├── stream-controller.ts       # SSE 协议解析 + 三路缓冲
│   ├── incremental-parser.ts      # 流式 Markdown → block 列表
│   ├── block-router.ts            # 按 type 分发
│   ├── dom-controller.ts          # data-block-id DOM 管理
│   ├── types.ts                   # 核心类型定义
│   ├── plugins/
│   │   ├── markdown.ts            # 依赖 marked
│   │   ├── code-highlight.ts      # 依赖 highlight.js
│   │   ├── mermaid.ts             # 依赖 mermaid
│   │   ├── echarts.ts             # 依赖 echarts
│   │   ├── thinking-renderer.ts   # <details> 折叠
│   │   ├── tool-call.ts           # 工具调用卡片
│   │   └── tool-result.ts         # 工具结果展示
│   └── shared/
│       ├── card-wrapper.ts        # code/mermaid/echarts 共享卡片
│       ├── sanitize.ts            # DOMPurify 封装
│       └── block-id.ts            # 稳定 block ID 生成
├── examples/
│   └── basic.html
└── README.md
```

## Risks / Trade-offs

| 风险 | 说明 | 缓解措施 |
|------|------|---------|
| 路线A全量解析随消息增长变慢 | 长对话中 buffer 内容不断累积，marked.parse() 时间线性增长 | rAF 帧间隔内实测 100KB < 5ms 可接受；如不足可切路线B |
| 插件版本冲突 | 用户可能已有 marked/mermaid/echarts 的其他版本 | 插件架构不锁版本，用户自行安装；UMD 全量包内部锁定 |
| 异步渲染与流中断竞争 | Mermaid/ECharts 渲染完成时流可能已被用户中止 | DOM Controller 维护 abort 信号，渲染完成后检查是否已清理 |
| 跨浏览器兼容 | ESM 和 rAF 在 IE 不支持 | 目标现代浏览器；UMD 包提供降级方案提示 |

## Open Questions

- 代码块流式输出时，未闭合的 fence 是否要做"实时语法高亮预览"？当前设计先不做，等 ` ``` ` 闭合后再高亮
- incrementParsing 的"稳定区"超时回退策略参数——buffer 等待多少行/毫秒后强制渲染？
- tool_call → tool_result 的关联在消息列表中的时序保证——如果 tool_result 先于 tool_call 到达怎么办？
