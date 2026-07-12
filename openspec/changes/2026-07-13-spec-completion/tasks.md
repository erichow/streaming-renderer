## 1. 新增 spec

- [x] 1.1 创建 `card-wrapper` spec：Card 结构、复制/下载按钮、展开收起、占位状态支持
- [x] 1.2 创建 `placeholder-strategy` spec：CardWrapper 占位、高度预估、CSS cross-fade、连续防抖
- [x] 1.3 创建 `external-api` spec：构造函数、handleSSEEvent、injectMessage、stop、flush、reset、destroy

## 2. 修改已有 spec — 结构对齐

- [x] 2.1 `dom-lifecycle`：补 AbortController 机制（每轮生成 + Promise.race + reset 重建）+ 多来源排序
- [x] 2.2 `incremental-markdown`：全量解析 → 稳定区解析 + generic fence（不再只写 mermaid）
- [x] 2.3 `plugin-system`：补 Block type 枚举表（sync/async 标记）+ Sync/async 区分 + 异步取消

## 3. 修改已有 spec — 占位符/Card 引用对齐

- [x] 3.1 `mermaid-render`：占位符场景引用 placeholder-strategy + CardWrapper；新增 cross-fade 替换 + XSS 过滤
- [x] 3.2 `echarts-render`：占位符场景引用 placeholder-strategy + CardWrapper；新增 cross-fade 替换

## 4. 修改已有 spec — 安全 & 视觉完善

- [x] 4.1 `thinking-display`：补 Visual style consistency（与 CardWrapper 统一圆角/边框/间距）
- [x] 4.2 `tool-call-display`：补 Security scenario（arguments 纯展示不 eval）

## 5. 文档更新

- [x] 5.1 更新概要设计 `streaming-renderer-design.md`：新增挑战 #6、展开 AbortController 细节、新增 4.6 占位符策略

## 6. 归档

- [x] 6.1 创建本 change proposal（`2026-07-13-spec-completion`）