---
name: grok-adapter
description: Grok 平台适配器（第 5 个）— 角色靠 bg-surface-l1 背景类、思考在 .thinking-container 外层、公式无 katex-display
metadata:
  type: reference
---

# Grok 适配器（grok.com，V0.16.3）

第 5 个平台。加平台 checklist 见 [[deepseek-adapter]]。

## DOM 锚点（2026-06-01 真实 HTML 核对）
- 消息：`.message-bubble`
- 正文：`.response-content-markdown`（**user/assistant 都在同名容器**——故不能靠正文容器判角色！）
- **角色判定**：用户气泡带 `bg-surface-l1` 背景类（`el.classList.contains('bg-surface-l1') ? 'user' : 'assistant'`）。这是与 DeepSeek/Claude 不同的关键点——那俩靠「是否含助手正文容器」判，Grok 两者正文容器同名，只能靠用户气泡的背景样式类。
- 思考：助手「Thought for Xs」推理在 `.thinking-container`（在 `.response-content-markdown` **之外**）→ 从正文容器抽取天然排除思考；`includeThinking` 时 `extractThinking(el, {selectors:['.thinking-container',…], excludeSelector:'.response-content-markdown'})` 抽回。
- 公式：**块公式无 `.katex-display`**，是 `<p>` 内嵌 `.katex`（annotation 带原文 LaTeX）→ walker 当行内 `$..$` 处理，LaTeX 保留（块/行内区分丢失，可接受）。
- 代码：Shiki（`.shiki not-prose` 含 `<pre>`），walker 代码启发式吃。

## 坑 / 边界
- **角色判定的「依据」每个平台不同**：ChatGPT=`data-message-author-role`、Claude/DeepSeek=「是否含助手正文容器」、Grok=用户气泡背景类 `bg-surface-l1`。新平台先搞清「user/assistant 怎么区分」——别假设能复用上一个的判据。
- Grok 块公式不标 `.katex-display` → 当行内公式（可接受）；类名是 Tailwind 工具类，改版风险，M4 监控。
- 验证：`new JSDOM(html)` 挂 globals → `await grokAdapter.extract()` → 序列化 MD（一次性 `verify-*.mts`，gitignore 挡）。真实 HTML 验证：18 条消息完美交替、「Thought for」未泄漏、代码/公式正确。

## 相关
- [[deepseek-adapter]]（加平台 checklist）、[[m3-claude-gemini-adapters]]、[[m9-thinking]]（thinking-container 复用 extractThinking）。
