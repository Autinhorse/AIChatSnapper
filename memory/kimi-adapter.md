---
name: kimi-adapter
description: Kimi 适配器（第 8 个，月之暗面）— segment-container、角色靠 user-content、用户排除 action 按钮、公式同豆包硬伤
metadata:
  type: reference
---

# Kimi 适配器（kimi.com / kimi.moonshot.cn，V0.16.6）

第 8 个平台。加平台 checklist 见 [[deepseek-adapter]]。

## DOM 锚点（2026-06-01 真实 HTML 核对）
- 消息：`.segment-container`（14 个=14 条完美交替）
- **角色**：用户含 `.user-content`（纯文本输入）→ `el.querySelector('.user-content') ? 'user' : 'assistant'`；助手含 `.markdown`。
- 用户正文：从 `.user-content` 抽取（旁边 `.segment-user-actions` 含 Edit/Copy/Share 按钮 → 必须只取 `.user-content`，否则按钮文案混入）。
- 助手正文：`.markdown`（代码块 `.segment-code` 含 `<pre>` + `<code class="language-*">` → **代码语言能取到**，比 DeepSeek/豆包好；`.segment-code-lang` 是额外语言标签）。

## ❌ 公式同豆包硬伤
- Kimi KaTeX 只渲 `.katex-html` 视觉，**无 annotation、无 katex-display、DOM 无 LaTeX 源**（`.katex`×10 但 annotation=0、`\frac{`=0）→ 公式无法还原、复杂分式/根号导出错乱，简单公式基本可读。非公式内容正常。
- 同豆包：是平台不暴露源，不为单平台改共享 walker。

## 坑 / 边界
- 用户消息务必从 `.user-content` 抽（含 action 按钮的容器在外层）。
- 代码语言 Kimi 有（`<code class="language-*">`）；公式 Kimi 无源。
- 类名 `segment-*` 较语义、相对稳；改版仍需 M4 监控。

## 相关
- [[deepseek-adapter]]（checklist）、[[doubao-adapter]]（公式无源同源问题）、[[m3-claude-gemini-adapters]]。
