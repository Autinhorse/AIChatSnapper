---
name: m13-image-card
description: M13 图片/长图分享卡片 — buildCardHtml 自包含卡片 + offscreen html2canvas 渲自有干净 HTML
metadata:
  type: project
---

# M13 — 导出为图片 / 长图分享卡片（V0.14）

把对话渲成一张样式化分享长图（PNG）。**走「渲我们自己生成的干净 HTML」路线**，不截 live 聊天页。

## 实现
- `shared/preview.ts buildCardHtml(conv, {width=720, theme, branding})`：纯函数（可 vitest 测），产出**自包含内联 `<style>` 的卡片 HTML**——头部标题/平台/时间 + 可选前言 + 复用 `previewBodyHtml` 正文 + 免费版署名 `AI Chat Snapper · browserextensions.co/aichatsnapper`。深浅主题用内联 hex 色。
- offscreen `renderImage`：`document.createElement('div')` 设 `position:fixed;left:-99999px;top:0;width:W`（离屏但参与布局，**不能 display:none** 否则 html2canvas 量不到尺寸）→ `innerHTML = buildCardHtml` → **`html2canvas` 动态 import**（仅图片导出拉，隔离）→ `{scale:2, useCORS:true, backgroundColor}` → `canvas.toBlob('image/png')` → `URL.createObjectURL` → SW `chrome.downloads`。
- `ExportFormat` 加 `'image'`（二进制，`TextFormat` 排除）；`background.doExportImage`（theme 跟随 `settings.pdf.theme`）；`RENDER_IMAGE`/`IMAGE_RENDERED` 消息；Popup/预览/设置加 PNG 档（Popup grid-cols-6）。

## 关键决策 / 坑
- **为何渲自有 HTML 而非截 live 页**：Web Snapper 当年弃用 html2canvas 是因截**任意网页**（跨域图、复杂 CSS 全是坑）。本品渲**自己生成的干净 HTML**=受控环境，那些坑大概率不触发。
- **内联 hex 色，避开 Tailwind v4 oklch**：html2canvas 1.4.1 不认 oklch（Tailwind v4 默认色），会报错。卡片样式全用 hex，不用 Tailwind class。
- **离屏元素要参与布局**：`left:-99999px` 可量尺寸；`display:none` 不行。
- html2canvas 动态 import → 不进 offscreen 主路径（同 math-png/docx-math 懒加载套路）。

## 边界
- 跨域无 CORS 的对话图片块 html2canvas 可能跳过（同 PDF 图占位）。
- 超长对话 canvas 单边可能撞 ~32767px 上限（未分段；Web Snapper 是分页/分块处理的）。
- offscreen 实际渲染（视觉、超长图）**待真实冒烟**。
- 备选路线（若受控 HTML 仍出问题）：搬 Web Snapper 的逐屏 captureVisibleTab 截图引擎（capture.ts+pdf-writer）。

## 跨插件复用决策（与用户对齐，记于 CLAUDE.md 状态块）
- Web Snapper（`C:\My_Works\PageCatcher`，同栈）与本品**导出引擎两套哲学**：栅格截图快照 vs 矢量从模型重排 → 高层导出器不可互换。可共享=基设 + 截图引擎 + 交叉矢量序列化器。
- 方针：两者都在开发中 → 现在机会式搬模块、不搬架构；先做完 AI Chat Snapper →1.0；回 Web Snapper 复盘时才建 shared core 双向打通（本品 i18n/矢量导出 ↔ WS 截图引擎/history/branding）。

## 相关
- [[m11-preview]]（previewBodyHtml/esc 复用）、[[m5-vector-pdf]]/[[m6-docx]]（offscreen 渲染套路）、[[m10-pdf-custom]]（theme）。
