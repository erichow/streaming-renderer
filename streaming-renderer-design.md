# 大模型流式回复渲染引擎 — 概要设计

## 1. 概述

为 Web 应用设计一个纯 JS 的流式渲染引擎，支持模型输出的实时增量渲染。

**支持的内容类型**：

| 类型 | 说明 | 来源 |
|------|------|------|
| 普通 Markdown | 标题、段落、列表、表格、引用等 | `content` delta → Markdown 解析 |
| 代码高亮 | 各语言语法高亮 + 复制按钮 | `content` delta → fence 块 |
| Mermaid 图表 | 流程图、时序图、类图等 | `content` delta → ` ```mermaid ` |
| ECharts 图表 | 柱状图、折线图、饼图等 | `content` delta → ` ```echarts ` |
| 推理/思考块 | 模型内部推理过程（DeepSeek-R1、OpenAI o1） | `reasoning_content` delta |
| 工具调用块 | 模型请求调用 function/tool | `tool_calls` delta |
| 工具结果块 | 工具执行返回的结果 | 后端执行工具后插入消息列表 |

---

## 2. 核心挑战

| # | 挑战 | 说明 |
|---|------|------|
| 1 | **流式输入 vs 块级语法** | Markdown 的代码块（fence）、表格等在流未完成时语法不完整，直接解析会"闪烁"或错误渲染 |
| 2 | **增量渲染性能** | 每个 token 触发完整 Markdown 解析 + DOM 更新会卡死，需要节流缓冲 |
| 3 | **异构内容生命周期** | 普通文本/代码高亮/Mermaid/ECharts/推理/工具调用的渲染时机和代价各不相同 |
| 4 | **多来源 block 混合排序** | SSE 协议事件（reasoning / tool_calls）和 Markdown 文本内容是两类数据源，需要按到达顺序交织插入 DOM |
| 5 | **安全性** | 模型输出可能包含 XSS，所有渲染内容必须经过安全过滤 |
| 6 | **流中断 & 资源清理** | 用户中止生成、SSE 断连或切换对话时，需中止进行中的异步渲染（Mermaid/ECharts）、清理占位符、丢弃未闭合的半成品 block |

---

## 3. 架构总览

### 3.1 分层架构

```mermaid
flowchart TB
    subgraph L1[StreamController — 流接入 + 协议解析 + 节流]
        direction TB
        content_buf["content<br/>buffer"]
        reasoning_buf["reasoning_content<br/>buffer"]
        toolcall_buf["tool_calls<br/>buffer（按 index 组装）"]
    end

    subgraph L2[IncrementalParser — 流式 Markdown 解析]
        parser["维护行级状态机<br/>只解析已闭合的块"]
    end

    subgraph L3[BlockRouter — 统一分发]
        router["按 block type 路由"]
    end

    subgraph L4[Renderers — 各类型渲染器]
        direction TB
        think_rend["Thinking<br/>Renderer"]
        md_rend["Markdown<br/>Renderer"]
        toolcall_rend["ToolCall<br/>Renderer"]
        toolresult_rend["ToolResult<br/>Renderer"]
        subgraph CardW["Card 包裹"]
            code_rend["Code<br/>Renderer"]
            mermaid_rend["Mermaid<br/>Renderer"]
            echarts_rend["ECharts<br/>Renderer"]
        end
    end

    subgraph L5[DOM Controller — 增量更新 + 占位符管理]
        domctl["按 block-id 局部 patch<br/>异步块先占位再替换"]
    end

    L1 -->|"content text"| L2
    L1 -->|"thinking / tool_call blocks"| L3
    L2 -->|"markdown / code /<br/>mermaid / echarts blocks"| L3
    L3 --> L4
    L4 --> L5

    msglist["消息列表（tool_result）"] -.->|"插入"| L3
```

### 3.2 两类 Block 的数据流

```mermaid
flowchart LR
    subgraph Protocol[SSE 协议事件]
        rc["reasoning_content"]
        tc["tool_calls"]
        ct["content"]
    end

    rc -->|"累积 → flush"| thinking["thinking block"]
    tc -->|"按 index 组装"| toolcall["tool_call block"]
    ct -->|"文本缓冲"| parser["Markdown Parser"]
    parser -->|"拆解"| md["markdown block"]
    parser -->|"拆解"| code["code block"]
    parser -->|"拆解"| mermaid["mermaid block"]
    parser -->|"拆解"| echarts["echarts block"]

    thinking --> router["BlockRouter"]
    toolcall --> router
    toolresult --> router
    md --> router
    code --> router
    mermaid --> router
    echarts --> router

    msglist["消息列表"] -->|"工具执行后插入"| toolresult
```

### 3.3 Block 生命周期

```mermaid
sequenceDiagram
    participant SSE as SSE Stream
    participant SC as StreamController
    participant IP as IncrementalParser
    participant BR as BlockRouter
    participant ML as 消息列表
    participant DC as DOM Controller

    SSE->>SC: delta { reasoning_content: "..." }
    SC->>BR: thinking block（流式更新，isStreaming=true）
    BR->>DC: 插入/更新折叠卡片（"思考中..."）

    SSE->>SC: delta { content: "好的，" }

    SSE->>SC: delta { content: "```mermaid<br/>graph TD<br/>A-->B<br/>```<br/>" }
    SC->>IP: text chunk
    IP->>BR: mermaid block（isComplete=true）
    BR->>DC: 立即插入占位符（占坑）
    BR-->>DC: ...异步渲染 SVG...（不阻塞后续事件）

    SSE->>SC: delta { tool_calls: [...] }
    SC->>BR: tool_call block
    BR->>DC: 插入工具调用卡片

    Note over DC: 后端执行工具... 返回结果
    ML->>BR: tool_result block（工具结果消息）
    BR->>DC: 渲染工具结果
    DC->>DC: 通过 data-tool-call-id 关联到对应 tool_call

    Note over DC: mermaid 异步完成
    BR->>DC: 替换占位符 → SVG

    SSE-->>SC: [finish / stop] 流结束或用户中止
    SC->>DC: flush + finish 信号
    DC->>DC: abort 未完成的异步渲染<br/>移除残留占位符<br/>丢弃未闭合的半成品 block
```

### 3.4 节流策略：按帧消费

```mermaid
flowchart LR
    sse["SSE events"] -->|"push"| buf["Buffer"]
    buf -->|"rAF 触发<br/>取出所有积压"| flush["flush()"]
    flush -->|"text"| parser["Markdown Parser"]
    flush -->|"protocol blocks"| router["BlockRouter"]
```

不使用 `throttle(16ms)`，而是用 `requestAnimationFrame`：每次 rAF 触发时一次性消费 buffer 中所有积压，约 16ms 一帧，在后台 tab 自动降频。

---

## 4. 各层职责简述

### 4.1 StreamController

**职责**：解析 SSE 协议事件，拆出三类 delta 并缓冲。

- `reasoning_content` → ReasoningBuffer 累积，`content` 首次到达时 flush 为 thinking block
- `tool_calls` → 按 `index` 聚合 arguments 片段，`finish_reason` 到达时 flush 为 tool_call block
- `content` → TextBuffer 累积，rAF 触发时交给 IncrementalParser

**关键时序**：
- DeepSeek-R1：`reasoning_content` 和 `content` 先后到达，不交织
- OpenAI / Anthropic：`tool_calls` 的 arguments 按 index 分片到达，需累积拼接
- 工具结果**不来自 SSE stream**，而是后端执行工具调用后，将结果作为一条 `role: "tool"` 消息插入到消息列表中，由渲染引擎统一渲染

### 4.2 IncrementalParser

**职责**：流式 Markdown 文本 → 结构化的 block 列表。

> **注**：所有 `content` 文本都经过 Markdown Parser。纯文本（无 Markdown 语法）是 Markdown 的合法子集，解析后即 `<p>文本</p>`，不会丢失或变形。无需在 Parser 之前区分"是否包含 Markdown 语法"。

**路线 A（推荐优先）**：**全量解析，增量渲染**。找出最后一个完整换行符作为"稳定区"，对其做 `marked.parse()` 全量重解析，产出完整 block 列表；DOM Controller 再按 block-id 做增量 patch，内容未变的 block 跳过 DOM 操作。未闭合的 fence 块不参与解析。

**路线 B（后续优化）**：行级状态机，逐行产出 block，O(新增行) 而非 O(总行)。

**关键行为**：block 一旦闭合就立即产出，不等待整条消息结束。例如流式输出中 ` ```mermaid ` 到 ` ``` ` 之间的内容一旦闭合，马上产出 mermaid block 交给 BlockRouter 异步渲染，此时前后的 Markdown 文本还在继续流式输出。

### 4.3 BlockRouter

**职责**：统一入口，按 type 分发到对应 Renderer。

| Block 类型 | 来源 | 渲染器 | 同步/异步 |
|-----------|------|--------|----------|
| `thinking` | StreamController | ThinkingRenderer | 同步（内部子渲染 Markdown） |
| `tool_call` | StreamController | ToolCallRenderer | 同步 |
| `tool_result` | 消息列表（工具执行后插入） | ToolResultRenderer | 同步 |
| `markdown` | IncrementalParser | MarkdownRenderer | 同步 |
| `code` | IncrementalParser（fence） | CodeRenderer | 同步 |
| `mermaid` | IncrementalParser（fence） | MermaidRenderer | **异步** |
| `echarts` | IncrementalParser（fence） | EChartsRenderer | **异步** |

> `code` / `mermaid` / `echarts` 三类 block 渲染时统一包裹 **Card**（提供展开/收起、复制、下载等通用操作）。

### 4.4 各 Renderer

| Renderer | 职责简述 |
|----------|---------|
| **CardWrapper** | 为 `code` / `mermaid` / `echarts` 提供统一的卡片容器：标题栏（语言标签/图表类型）、工具栏（复制/下载/展开收起）、内容区。不单独存在，被三个 Renderer 组合使用 |
| **ThinkingRenderer** | `<details>` 折叠卡片，流式中显示"思考中..."，完成后显示耗时；内部内容走 Markdown 子渲染。视觉风格与 CardWrapper 统一（圆角/边框/间距），但交互模式不同（无工具栏，折叠是首要操作） |
| **MarkdownRenderer** | `marked` / `markdown-it` 渲染富文本，输出过 `DOMPurify` |
| **CodeRenderer** | `highlight.js` / `Prism` 语法高亮，输出由 CardWrapper 包裹（含语言标签 + 复制按钮） |
| **MermaidRenderer** | 异步调用 `mermaid.render()` 生成 SVG，输出由 CardWrapper 包裹（含图表类型标签 + 下载按钮） |
| **EChartsRenderer** | 解析 JSON option，`echarts.init().setOption()` 渲染图表，输出由 CardWrapper 包裹（含图表类型标签 + 下载按钮） |
| **ToolCallRenderer** | 展示工具名 + 参数（短参数内联、长参数折叠），带状态图标（🔧 调用中 / ✅ 完成） |
| **ToolResultRenderer** | 按结果类型自适应：Markdown 文本 / JSON（格式化高亮） / 纯文本；通过 `data-tool-call-id` 与调用块关联 |

### 4.5 DOM Controller

**职责**：统一的 DOM 操作入口，所有 Renderer 不直接操作 DOM。

- 每个 block 分配稳定的 `block-id`（基于内容起始位置），DOM 通过 `data-block-id` 标记
- 更新时按 id 局部 patch（`morphdom` 或手动替换），而非全量 `innerHTML`
- **去重**：同一 block-id 在前后两次解析中内容未变化 → 跳过，不触发 Renderer。Mermaid / ECharts 渲染完成后即使 Markdown Parser 再次全量解析，也不会重复渲染
- 异步 Renderer（Mermaid / ECharts）先插占位，渲染完成后替换
- 保证多来源 block 按到达顺序插入
- **清理**：接到 `stop` / `error` / `finish` 信号时，abort 所有进行中的异步渲染，移除未替换的占位符，丢弃未闭合的半成品 block

---

## 5. 安全防护

| 措施 | 说明 |
|------|------|
| DOMPurify | 所有 Markdown 渲染后的 HTML 必须经过 `DOMPurify.sanitize()` |
| 用户输入回显 | 同样走 sanitize，防御 `<script>`、`<img onerror>` 等注入 |
| ECharts option | 校验 JSON 合法性，拒绝非法 payload |
| Mermaid 代码 | 基本校验，拒绝含 `<script` 等危险标签的输入 |
| tool_call arguments | 纯展示，不做 `eval` 或执行 |

---

## 6. 外部 API 设计

```js
const renderer = new StreamingRenderer({
  target: document.getElementById('app'),
  plugins: ['markdown', 'mermaid', 'echarts', 'code-highlight', 'thinking', 'tool-call'],

  // 按类型配置
  markdown:     { engine: 'marked', breaks: true, gfm: true },
  codeHighlight:{ engine: 'highlight.js', theme: 'github-dark' },
  mermaid:      { theme: 'default' },
  thinking:     { defaultOpen: true, title: '思考过程', showDuration: true },
  toolCall:     { maxArgsPreview: 100, autoCollapseArgs: true },

  // 生命周期
  onBlockComplete: (block) => {},
  onToolCall:      (toolCall) => {},
  onError:         (err) => {},
});

// 核心方法
renderer.handleSSEEvent(delta);   // 喂入 SSE delta 对象（流式消息）
renderer.injectMessage(message);  // 注入非流式消息（tool_result 等）
renderer.flush();                 // 强制消费缓冲
renderer.reset();                 // 重置（新一轮对话）
renderer.destroy();               // 销毁实例
```

---

## 附录 A：推荐技术选型

| 组件 | 推荐 | 备选 |
|------|------|------|
| Markdown 解析 | **marked** | markdown-it |
| 代码高亮 | **highlight.js** | Prism |
| Mermaid 图表 | **mermaid** | — |
| ECharts 图表 | **echarts** | — |
| HTML 安全过滤 | **DOMPurify** | — |
| DOM Diff | **morphdom** 或手动标记 | — |
| 数学公式 | **KaTeX** | MathJax |

## 附录 B：目录结构

```
src/streaming-renderer/
├── index.js
├── stream-controller.js
├── incremental-parser.js
├── block-router.js
├── dom-controller.js
├── renderers/
│   ├── card-wrapper.js        # Code/Mermaid/ECharts 共享卡片容器
│   ├── markdown-renderer.js
│   ├── code-renderer.js
│   ├── mermaid-renderer.js
│   ├── echarts-renderer.js
│   ├── thinking-renderer.js
│   ├── tool-call-renderer.js
│   └── tool-result-renderer.js
└── utils/
    ├── sanitize.js
    ├── block-id.js
    └── json-formatter.js
```

## 附录 C：参考资料

- [marked.js](https://marked.js.org/)
- [morphdom](https://github.com/patrick-steele-idem/morphdom)
- [Mermaid API](https://mermaid.js.org/config/usage.html)
- [ECharts API](https://echarts.apache.org/en/api.html)
- [DOMPurify](https://github.com/cure53/DOMPurify)
- [highlight.js](https://highlightjs.org/)
