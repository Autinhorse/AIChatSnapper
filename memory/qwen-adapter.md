---
name: qwen-adapter
description: 通义千问适配器（第 10 个，阿里）— message-select-wrapper-question/answer 混合选择器、哈希类属性子串匹配、站点名标题回退
metadata:
  type: reference
---

# 通义千问适配器（tongyi.com / chat.qwen.ai，阿里，V0.16.8）

第 10 个平台（凑满 10）。加平台 checklist 见 [[deepseek-adapter]]。

## DOM 锚点（2026-06-01 真实 HTML 核对）
- 混合选择器：用户 `[class*="message-select-wrapper-question"]`、助手 `[class*="message-select-wrapper-answer"]`（各 7，DOM 顺序交替）。**类名带哈希后缀（CSS Modules，如 `-oonUAN`）→ 用属性子串选择器 `[class*=...]`**。
- 用户正文：`[class*="question-text-card"]`；助手正文：`[class*="markdown-pc-special-class"]`（KaTeX 带 annotation，公式有源）。
- **❌ `data-role` 不可用**：页面 141 个 `data-role` 全是 `icon`/`capsule` 等图标/UI 钩子，不是消息角色 → 必须靠 question/answer wrapper 类判角色。
- 标题：`document.title` 是「千问-阿里 AI 助手」（站点名，非对话标题）→ 加入 `GENERIC_TITLE` 正则（`千问|通义`）让 resolveTitle 回退到首条用户提问。

## 坑 / 边界
- 哈希后缀类改版即变 → 用 `[class*=]` 子串匹配 + M4 监控。
- `data-role` 是诱饵（看着像角色，实为图标）——再次印证「角色判据每平台不同、必须真实 HTML 验证」。

## 相关
- [[deepseek-adapter]]（checklist）、[[perplexity-adapter]]（同为 question/answer 混合选择器）、[[mistral-adapter]]（对比：那个 data-message-author-role 真能用，这个 data-role 不能）。
