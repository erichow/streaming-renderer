## 1. 项目初始化

- [x] 1.1 初始化 npm 项目，创建 package.json 和 tsconfig.json
- [x] 1.2 配置构建工具（esbuild 或 tsup），输出 UMD + ESM 双格式
- [x] 1.3 创建目录结构（src/plugins/、src/shared/、examples/）
- [x] 1.4 定义核心类型（types.ts）：Block、BlockType、Plugin、SSEDelta、StreamingRendererOptions

## 2. StreamController — SSE 协议解析与缓冲

- [x] 2.1 实现 StreamController 类，解析 SSE delta 提取 content / reasoning_content / tool_calls
- [x] 2.2 实现 TextBuffer 累积 content，按 requestAnimationFrame 触发 flush
- [x] 2.3 实现 ReasoningBuffer 累积 reasoning_content，首条 content 到达时 flush
- [x] 2.4 实现 ToolCallBuffer 按 index 聚合 tool_calls arguments，finish_reason 到达时 flush
- [x] 2.5 实现 flush() 强制消费和 reset() 重置方法

## 3. 稳定 block-id 生成

- [x] 3.1 实现基于内容起始位置的稳定 block-id 生成器（block-id.ts）

## 4. IncrementalParser — 流式 Markdown 解析（路线A）

- [x] 4.1 集成 marked，实现全量文本 → block 列表的增量解析
- [x] 4.2 实现未闭合 fence 块检测（跳过不产出）
- [x] 4.3 检测 ```mermaid 和 ```echarts 特殊 fence 产出对应 block 类型
- [x] 4.4 为每个 block 分配稳定的 block-id
- [x] 4.5 实现已完成 block 标记 isComplete: true

## 5. BlockRouter — 统一分发

- [x] 5.1 实现 BlockRouter 维护 type → renderer 映射表
- [x] 5.2 实现 registerPlugin() / registerPlugins() 注册接口
- [x] 5.3 实现 route() 按 block.type 分发到对应插件，fallback 处理未知类型

## 6. DOM Controller — 增量 DOM 管理

- [x] 6.1 实现 DOM Controller 维护 Map<blockId, HTMLElement>
- [x] 6.2 实现新 block 的 appendChild 插入
- [x] 6.3 实现已存在 block 的 content 更新（同 block-id 内容变化时）
- [x] 6.4 实现同 block-id 内容未变时跳过（去重）
- [x] 6.5 实现异步 block 占位符插入 → 渲染完成替换
- [x] 6.6 实现 abort 清理：取消进行中的异步渲染，移除未替换占位符，丢弃未闭合 block
- [x] 6.7 实现 block 顺序保证（多来源 block 按到达顺序插入）

## 7. DOMPurify 安全过滤

- [x] 7.1 实现 sanitize.ts 封装 DOMPurify.sanitize()

## 8. MarkdownRenderer 插件

- [x] 8.1 实现 Markdown 插件：marked.parse() 转 HTML → DOMPurify → 返回 HTMLElement
- [x] 8.2 支持 GFM、断行等配置选项

## 9. CardWrapper — 共享卡片容器

- [x] 9.1 实现 CardWrapper：标题栏（语言/图表类型标签）、工具栏（复制/下载/展开收起）、内容区
- [x] 9.2 实现复制到剪贴板功能
- [x] 9.3 实现下载功能（SVG 或 PNG）
- [x] 9.4 实现代码长内容展开/收起

## 10. CodeRenderer 插件

- [x] 10.1 实现代码高亮插件，集成 highlight.js
- [x] 10.2 代码块输出由 CardWrapper 包裹（语言标签 + 复制按钮）

## 11. ThinkingRenderer 插件

- [x] 11.1 实现 Thinking 插件：<details>/<summary> 折叠卡片
- [x] 11.2 流式更新推理中文本，显示"思考中..."状态
- [x] 11.3 推理完成后显示耗时
- [x] 11.4 内部内容走 Markdown 子渲染

## 12. ToolCallRenderer 插件

- [x] 12.1 实现 ToolCall 插件：展示工具名 + JSON 参数
- [x] 12.2 短参数内联、长参数可折叠
- [x] 12.3 状态图标：调用中 🔧 / 完成 ✅

## 13. ToolResultRenderer 插件

- [x] 13.1 实现 ToolResult 插件
- [x] 13.2 Markdown 文本渲染 / JSON 格式化高亮自适应
- [x] 13.3 通过 data-tool-call-id 与对应 tool_call 关联

## 14. MermaidRenderer 插件

- [x] 14.1 实现 Mermaid 插件：异步 mermaid.render() → SVG
- [x] 14.2 渲染前占位符，渲染后替换
- [x] 14.3 错误处理：渲染失败显示错误 + 源码回退
- [x] 14.4 输出由 CardWrapper 包裹（图表类型标签 + 下载按钮）

## 15. EChartsRenderer 插件

- [x] 15.1 实现 ECharts 插件：JSON option 解析 → echarts.init().setOption()
- [x] 15.2 渲染前占位符，渲染后替换
- [x] 15.3 非法 JSON 显示错误 + 源码回退
- [x] 15.4 输出由 CardWrapper 包裹（图表类型标签 + 下载按钮）

## 16. StreamingRenderer 主类与 API

- [x] 16.1 实现 StreamingRenderer 主类，整合所有模块
- [x] 16.2 实现 handleSSEEvent(delta) 方法
- [x] 16.3 实现 injectMessage(message) 方法（tool_result 注入）
- [x] 16.4 实现 flush() / reset() / destroy() 生命周期方法
- [x] 16.5 实现配置 options 合并与插件初始化
- [x] 16.6 实现事件回调：onBlockComplete、onToolCall、onError

## 17. CSS 样式

- [x] 17.1 编写基础 CSS：消息容器、Markdown 排版样式
- [x] 17.2 编写 Thinking 卡片折叠样式
- [x] 17.3 编写 CardWrapper 卡片、工具栏样式
- [x] 17.4 编写 ToolCall / ToolResult 卡片样式

## 18. 示例与文档

- [x] 18.1 创建 examples/basic.html 基础示例
- [x] 18.2 编写 README.md 使用文档
- [x] 18.3 发布 npm 包配置
