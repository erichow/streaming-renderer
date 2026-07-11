## Why

AI 聊天应用的核心体验是"边生成边看"，但现有的 Markdown 渲染器都是为完整文档设计的——面对流式输出的 token 逐个到达的场景，要么闪烁、要么卡顿、要么不支持推理过程和工具调用这类 AI 特有的内容类型。需要一个**纯 JS、框架无关的流式渲染引擎**，嵌入到任何页面中，让 AI 回复实时呈现。

## What Changes

- 新建 `streaming-renderer` 库，纯 TypeScript，发布 UMD + ESM
- 实现 SSE 协议解析 + 三路缓冲（content / reasoning_content / tool_calls）
- 实现流式 Markdown 增量解析器（rAF 帧缓冲 + 全量解析 + block-id 增量 patch）
- 实现 BlockRouter 按 block type 分发到对应渲染器
- 实现 data-block-id 手动 DOM 增量更新（不用 morphdom）
- 实现插件架构：核心零依赖，各渲染器以插件按需加载
- 实现以下渲染器插件：
  - Markdown 渲染（依赖 marked）
  - 代码高亮（依赖 highlight.js）
  - Mermaid 图表（依赖 mermaid）
  - ECharts 图表（依赖 echarts）
  - 推理块折叠展示（thinking block）
  - 工具调用卡片（tool_call block）
  - 工具结果展示（tool_result block）
- 实现 CardWrapper 共享卡片容器（展开/收起、复制、下载）
- DOMPurify 过滤所有渲染 HTML
- 提供基本 CSS 样式文件

## Capabilities

### New Capabilities
- `stream-reception`: SSE 协议解析与缓冲，支持 content / reasoning_content / tool_calls 三通道
- `incremental-markdown`: 流式 Markdown 增量解析，支持 rAF 帧缓冲和稳定 block-id
- `dom-lifecycle`: data-block-id 驱动的 DOM 增量更新与生命周期管理
- `plugin-system`: 插件注册机制，核心与渲染器解耦
- `markdown-render`: Markdown 富文本渲染（marked + DOMPurify）
- `code-highlight`: 代码块语法高亮（highlight.js + CardWrapper）
- `mermaid-render`: Mermaid 图表异步渲染（占位符 → SVG 替换 + CardWrapper）
- `echarts-render`: ECharts 图表异步渲染（占位符 → canvas 替换 + CardWrapper）
- `thinking-display`: 推理过程折叠展示（details/summary + 流式更新）
- `tool-call-display`: 工具调用卡片（参数展示 + 状态图标）
- `tool-result-display`: 工具结果渲染（文本/JSON 自适应 + 与 tool_call 关联）

### Modified Capabilities
（无——新建项目，不涉及现有 spec 变更）

## Impact

- 新建 `streaming-renderer/` 目录
- 依赖：marked、highlight.js、mermaid、echarts、DOMPurify（均为插件级可选依赖）
- 无框架依赖，嵌入到任何页面（通过 `<script>` 标签或 ESM import）
