---
name: perplexity-adapter
description: Perplexity 适配器（第 6 个）— 答案引擎 query/prose 混合选择器、块公式 katex-display、引用源为内联文本
metadata:
  type: reference
---

# Perplexity 适配器（perplexity.ai，V0.16.4）

第 6 个平台。答案引擎，回合 = 「提问(query) → 答案(answer，带引用源)」。加平台 checklist 见 [[deepseek-adapter]]。

## DOM 锚点（2026-06-01 真实 HTML 核对）
- 用户提问：`.group/query`（Tailwind group 名；选择器要转义 `.group\\/query`）
- 助手答案：`.prose`（答案 Markdown 容器；KaTeX 公式带 annotation）
- 混合选择器 `MESSAGE_SEL = '.group\\/query, .prose'`，`roleOf = el.matches('.group\\/query') ? 'user' : 'assistant'`，两者 DOM 顺序交替（q,a,q,a…）。
- 块公式：**用 `.katex-display`**（比 Grok 好）→ walker 出块公式 `$$`。
- 代码：Perplexity 暴露语言在 `data-testid=code-language-indicator`（单独元素，非 `<code class=language-*>`）→ walker 取不到语言（同 DeepSeek，代码内容完整、仅缺语言标签）。

## 坑 / 边界
- **引用源（`data-pplx-citation`/`data-pplx-citation-url`）以内联文本呈现**：导出里成「pandas.pydata+1」之类附在句尾（来源保留、非链接脚注）。后续可用 `data-pplx-citation-url` 增强为真链接。
- **`.prose` 是通用 Tailwind 类**：本页恰好 5 个 = 5 答案，但其它 Perplexity 页面 `.prose` 可能出现在非答案区 → 误命中风险。M4 监控；必要时收紧到答案容器（暂无稳定 testid 父容器）。
- 长 query 有 `toggle-query-expand-button`（折叠展开）；折叠态可能只取到可见部分（多数仍完整）。
- 验证：`new JSDOM(html)` 挂 globals → `await perplexityAdapter.extract()` → 序列化 MD。真实 HTML：10 条消息完美交替、代码/块公式正确。

## 相关
- [[deepseek-adapter]]（加平台 checklist）、[[grok-adapter]]（各平台角色判据不同：Perplexity 靠 query/prose 混合选择器）、[[m3-claude-gemini-adapters]]。
