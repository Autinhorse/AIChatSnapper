---
name: doubao-adapter
description: 豆包适配器（第 7 个，字节）— data-message-id、角色靠 whitespace-pre-wrap、公式 LaTeX 不可还原的硬伤
metadata:
  type: reference
---

# 豆包适配器（doubao.com，字节，V0.16.5）

第 7 个平台。加平台 checklist 见 [[deepseek-adapter]]。

## DOM 锚点（2026-06-01 真实 HTML 核对）
- 消息：`[data-message-id]`（稳定钩子，6 个=6 条消息完美交替）
- **角色**：用户气泡含 `.whitespace-pre-wrap`（纯文本输入、右对齐 justify-end）→ `el.querySelector('.whitespace-pre-wrap') ? 'user' : 'assistant'`。（也可用 `.relative` 直含判助手，但 whitespace-pre-wrap 更语义。）
- 助手正文：`[data-render-engine]`（渲染后的 Markdown 容器；用户气泡也有 data-render-engine，故助手抽取用它、用户用 whitespace-pre-wrap 文本）。
- 用户为纯文本 → 按空行分段。

## ❌❌ 硬伤：公式 LaTeX 不可还原
- 豆包 KaTeX **只渲染 `.katex-html`（视觉，aria-hidden）**，**无 `katex-mathml`/`annotation`、无 `.katex-display`、DOM 里无 `$...$` 源**。
- 实测：`.katex`×11 但 `annotation[encoding="application/x-tex"]`=0；`\frac{`/`\sqrt{`=0（之前 grep 的 48 个 `frac` 是 CSS `--tw-numeric-fraction` **误命中**，不是 LaTeX）。
- 后果：walker 取不到原文 LaTeX → 把 katex-html 拍扁成乱码（如 `x=2a−b±b2−4ac`，应是 `\frac{-b±\sqrt{b²-4ac}}{2a}`）。**复杂公式（分式/根号/求和/极限）错乱，简单公式（`a²−b²=(a+b)(a−b)`）基本可读。**
- **决策**：豆包是字节大平台、价值高，非公式内容（绝大多数对话）完全正常 → 记录边界后照常上，不为这一平台改共享 walker。LaTeX 源可能在页面的 `<script>` 数据块里（SSR/hydration JSON），解析它平台特定且脆，暂不做。

## 坑 / 边界
- **代码块塌缩启发式坑（测试时踩）**：合成 fixture 正文太短（pre 之外文本 ≤30）会触发「含 pre + 外部短文本 → 整体当代码块」把标题/列表一起吞。真实豆包答案正文长、不触发。fixture 要把段落写够长。
- 类名多为 Tailwind/哈希，改版风险 → M4 监控。

## 相关
- [[deepseek-adapter]]（加平台 checklist）、[[m1-conversation-model]]（walker 代码塌缩启发式 + 公式 annotation 依赖）。
