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

## 图片（工具结果图/附件图，在 `.markdown` 之外）— V0.19.16
- 内容图全是 `img.image-main`、**在 `.markdown` 外** → `bodyBlocks('.markdown')` 够不到。①代码解释器工具图在 `.toolcall-container > .ipython-images-container > .ipython-images-list`；②用户附件在 `.attachment-list`。
- 修：`segmentImages` 按 `.segment-container` 补抓 `.markdown` 外的 `img.image-main`（按 src 去重、跳 `.markdown` 内已抽、归 user/assistant）。
- ⚠ 图都是 `loading="lazy"`；图床白名单 `*.moonshot.cn`。字节能否内联需真机看 SW `图片内联:X/Y`。

## 表格工具栏 UI 噪音剥离 — V0.19.17（用户报「放大的图标」真凶）
- Kimi 表格渲染带 `<div class="table markdown-table"><header class="table-actions">`：`.table-title` 含未译 i18n key **`segment.table`** + 下载/复制图标按钮（`<svg width=16 viewBox="0 0 1024 1024">`）+ **`common.copy`** 文案——**全在 `.markdown` 内**，旧版当正文抽出。
- 两修：①**walker 治本**（`dom-to-blocks svgContentBlock`）：显式 `width`&`height` 都 <48 即判图标跳过（不管 viewBox 多大）→ 图标不再被当内容 SVG 放大；②**kimi 适配器**：`bodyBlocks(el, '.markdown', '.table-actions')` 剥工具栏文字。
- 定性手段（沉淀）：`fitz` 抽真机 PDF 嵌入图＝0 证明「不是栅格图问题」→ 渲染页面见整页 `>` 箭头＝矢量 SVG → jsdom dump 块定位 table-actions。

## 坑 / 边界
- 用户消息务必从 `.user-content` 抽（含 action 按钮的容器在外层）。
- 代码语言 Kimi 有（`<code class="language-*">`）；公式 Kimi 无源。
- 类名 `segment-*` 较语义、相对稳；改版仍需 M4 监控。
- Kimi 在 `.markdown` 内塞 table-actions 工具栏（i18n key + 图标）→ 适配器 `excludeSelector` 剥（同 qwen popMenuItem）。

## 相关
- [[deepseek-adapter]]（checklist）、[[doubao-adapter]]（公式无源同源问题）、[[m3-claude-gemini-adapters]]。
