# streaming-renderer

纯 JS 流式渲染引擎，专为 AI 聊天响应设计。将 SSE 流式输出的 token 实时渲染为富文本。

## 特性

- **框架无关** — 纯 TypeScript 库，嵌入任何页面（`<script>` 或 ESM import）
- **流式渲染** — rAF 帧缓冲 + block-id 增量 DOM 更新，不闪烁不卡顿
- **插件架构** — 核心零依赖，渲染器按需加载
- **支持内容类型**：

| 类型 | 说明 |
|------|------|
| Markdown | 标题、段落、列表、表格、引用等 |
| 代码高亮 | highlight.js 语法高亮 + 卡片容器 |
| Mermaid 图表 | 流程图、时序图等异步渲染 |
| ECharts 图表 | 柱状图、折线图等异步渲染 |
| 推理块 | 折叠展示模型的 reasoning_content |
| 工具调用 | 工具名 + 参数展示，状态图标 |
| 工具结果 | JSON 格式化或 Markdown 展示 |

## 安装

```bash
npm install streaming-renderer
```

需要安装可选依赖以启用对应插件：

```bash
npm install marked highlight.js mermaid echarts dompurify
```

## 快速开始

```html
<div id="chat"></div>

<script type="module">
import {
  StreamingRenderer,
  markdownPlugin,
  codeHighlightPlugin,
  thinkingPlugin,
  toolCallPlugin,
  toolResultPlugin,
} from 'streaming-renderer'

const renderer = new StreamingRenderer({
  target: document.getElementById('chat'),
})

// 注册插件
renderer
  .use(markdownPlugin())
  .use(codeHighlightPlugin())
  .use(thinkingPlugin())

// 模拟流式输入 — 真实场景下每个 SSE delta 只含 1~2 个 token，高频到达
async function simulate(renderer) {
  // reasoning_content 逐 token 到达
  for (const t of ['我', '在', '思考', '…']) {
    renderer.handleSSEEvent({ reasoning_content: t })
    await new Promise(r => setTimeout(r, 30))
  }
  // content 逐 token 到达
  for (const t of ['#', ' Hello', '\n\n', 'World', '!']) {
    renderer.handleSSEEvent({ content: t })
    await new Promise(r => setTimeout(r, 30))
  }
}
simulate(renderer)

// 重置
renderer.reset()

// 销毁
renderer.destroy()
</script>
```

## API

### `new StreamingRenderer(options)`

| 参数 | 类型 | 说明 |
|------|------|------|
| `target` | `HTMLElement` | 渲染目标容器 |
| `plugins` | `Plugin[]` | 初始插件列表 |
| `onBlockComplete` | `(block) => void` | block 渲染完成回调 |
| `onError` | `(err) => void` | 错误回调 |

### 方法

| 方法 | 说明 |
|------|------|
| `use(plugin)` | 注册一个插件（链式调用） |
| `handleSSEEvent(delta)` | 喂入 SSE delta `{ content?, reasoning_content?, tool_calls? }` |
| `injectMessage(message)` | 注入非流式消息（`{ role: "tool", tool_call_id, content }`） |
| `flush()` | 强制消费缓冲 |
| `reset()` | 重置（新对话） |
| `destroy()` | 销毁实例 |

### 插件

```js
import { markdownPlugin } from 'streaming-renderer'
import { codeHighlightPlugin } from 'streaming-renderer'
import { thinkingPlugin } from 'streaming-renderer'
import { toolCallPlugin } from 'streaming-renderer'
import { toolResultPlugin } from 'streaming-renderer'
import { mermaidPlugin } from 'streaming-renderer'
import { echartsPlugin } from 'streaming-renderer'
```

## CSS

```html
<link rel="stylesheet" href="node_modules/streaming-renderer/css/streaming-renderer.css">
```

## 架构

```
SSE Stream
    │
    ▼
StreamController    ← 三路缓冲 (content / reasoning / tool_calls)
    │
    ▼
IncrementalParser   ← marked.parse() 全量重解析
    │
    ▼
BlockRouter         ← 按 type 分发到插件
    │
    ▼
DOM Controller      ← data-block-id 增量更新
    │
    ▼
   DOM
```

## License

MIT
