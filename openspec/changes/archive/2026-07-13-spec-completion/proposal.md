## Why

2026-07-12 的概要设计 v1 已经完成首批 spec 落地，但在设计评审中发现了 6 个 spec 缺口和 4 个小问题：新增的占位符策略（4.6）、外部 API（第 6 节）、CardWrapper 均无对应 spec；AbortController 细节、多来源排序、sync/async 区分在现有 spec 中缺失。本次变更将这些缺口一次性对齐，使 spec 与概要设计完全一致。

## What Changes

- 新增 3 个 spec：`card-wrapper`、`placeholder-strategy`、`external-api`
- 修改 7 个已有 spec：`dom-lifecycle`、`incremental-markdown`、`plugin-system`、`mermaid-render`、`echarts-render`、`thinking-display`、`tool-call-display`
- 核心改动：AbortController 取消机制、占位符策略（CardWrapper 包裹 + 高度预估 + CSS cross-fade + 连续防抖）、外部 API 六方法、block type 枚举表、sync/async 渲染区分、XSS 安全过滤、稳定区解析策略

## Capabilities

### New Capabilities
- `card-wrapper`: Card 共享容器组件规范（结构、工具栏、占位状态支持）
- `placeholder-strategy`: 异步渲染块占位符策略（结构、高度预估、过渡动画、防抖）
- `external-api`: StreamingRenderer 外部 API 规范（构造函数、六方法、生命周期回调）

### Modified Capabilities
- `dom-lifecycle`: 新增 AbortController 每轮生成机制 + Promise.race 包装；新增 Multi-source block ordering
- `incremental-markdown`: 全量解析改为稳定区解析（最后一个换行符边界）；generic fence 支持（mermaid/javascript/echarts）
- `plugin-system`: 新增 Block type 枚举表（7 种 + sync/async 标记）；新增 Sync/async render distinction + 异步取消
- `mermaid-render`: 占位符场景引用 placeholder-strategy + CardWrapper；新增 cross-fade 替换 + XSS 过滤
- `echarts-render`: 占位符场景引用 placeholder-strategy + CardWrapper；新增 cross-fade 替换
- `thinking-display`: 新增 Visual style consistency（与 CardWrapper 视觉统一）
- `tool-call-display`: 新增 Security scenario（纯展示不执行）

## Impact

- `openspec/specs/` 从 11 个 spec 增至 14 个
- 没有 API 破坏性变更——所有修改都是增量补充
- 7 个已有 spec 的旧内容全部保留，仅追加新 Requirement 或扩展已有场景