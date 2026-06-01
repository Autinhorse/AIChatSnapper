---
name: mistral-adapter
description: Mistral Le Chat 适配器（第 9 个）— data-message-author-role（同 ChatGPT）、公式完整、最干净的一个
metadata:
  type: reference
---

# Mistral Le Chat 适配器（chat.mistral.ai，V0.16.7）

第 9 个平台。最干净的一个——直接复用 ChatGPT 的角色约定。加平台 checklist 见 [[deepseek-adapter]]。

## DOM 锚点（2026-06-01 真实 HTML 核对）
- 消息 + 角色：`[data-message-author-role]`（值 user/assistant，**与 ChatGPT 同款**）→ `toRole(attr)`，无需猜角色判据。
- 助手正文：`[class*="markdown"]`（class 含哈希，用属性子串选择器）。
- 用户文本：`.whitespace-pre-wrap`（旁边有时间戳兄弟元素如「4:47pm」→ 从此容器抽取排除）。
- **公式完整**：KaTeX 带 `annotation` + `katex-display`（实测各 12）→ walker 块公式 `$$` + 原文 LaTeX。比豆包/Kimi（无 annotation）好太多。
- 代码块带 `<code class="language-*">` → 语言能取到。
- 标题：页面 title 常为「New chat」（通用）→ resolveTitle 回退首条用户消息（实测生效）。

## 坑 / 边界
- 类名含哈希，改版风险，M4 监控。
- 部分助手消息有「Worked for Xs」工具/思考前缀（在 markdown 容器外或内，未单独处理；M9 思考可后补 thinking-container 类选择器）。

## 相关
- [[deepseek-adapter]]（checklist）、[[m1-conversation-model]]（resolveTitle 回退 + walker）；角色判据这次是「直接读属性」（最省事），见 [[grok-adapter]] 关于各平台判据不同的总结。
