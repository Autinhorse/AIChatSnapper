---
name: m11-preview
description: M11 导出预览 + 元数据编辑 — 独立预览页、storage 交接、previewBodyHtml、Conversation.preface、EXPORT.filenameBase
metadata:
  type: project
---

# M11 — 轻量导出预览 + 关键字段编辑（V0.12）

导出前打开独立预览页，只读渲染对话 + 可改文件名/标题/前言/时间戳/格式，确认后导出。

## 数据流
1. Popup「预览并编辑后导出」→ `extractActive()`（抽取，复用 ensureContentScript）→ `chrome.storage.local.set({previewPayload:{conversation,format}})` → `chrome.tabs.create(chrome.runtime.getURL('src/preview/index.html'))` → `window.close()`。
2. 预览页 onMounted 读 `previewPayload` → 渲染。编辑标题/前言/时间戳(datetime-local↔ISO)/文件名/格式。
3. 导出：编辑后的 `Conversation{...conv, title, capturedAt, preface}` + `sendToBackground({type:'EXPORT', conversation, format, filenameBase})`。SW 用 filenameBase 覆盖模板文件名。

## 实现要点
- `src/preview/{index.html,main.ts,App.vue}`：**不在 manifest** → 必须在 `vite.config` `rollupOptions.input` 显式登记（同 offscreen；manifest 内的 popup/options 才自动发现）。
- `src/shared/preview.ts`（纯函数，可测）：`previewBodyHtml(conv)` blocks→HTML，`esc()` 转义所有文本内容（防注入），结构标签自产；行内复用 `parseInline`，公式 `latexToUnicode`。`v-html` 仅渲染本扩展生成的 HTML（文本已转义）。后续 M13 长图可复用。
- 模型 `Conversation.preface?: string`：MD/TXT 在正文前插入（`---`/SEP 分隔），PDF（doc-definition）/Word（doc-builder）按空行拆段渲染为斜体 muted，JSON 原样。
- `BackgroundRequest.EXPORT.filenameBase?`：覆盖 `buildNameBase` 的 base，SW `sanitizeFilename(filenameBase, nb.base)` 兜底。
- 预览页默认文件名 = `buildBase(conv, settings.filenameTemplate)`。

## 边界
- 仅 Popup「导出全部」走预览；选择导出/浮动面板仍直导（未接预览）。
- 预览是近似 HTML（非 PDF/Word 像素级）；行内公式转 Unicode 近似。
- CodeMirror 全文编辑留 v2（本期只读 + 元数据编辑）。
- datetime-local 用本地时区，导出转 ISO（`new Date(local).toISOString()`）。

## 验证
- `tests/preview.test.ts`(9)：previewBodyHtml 行内/块/转义、preface 在 MD/TXT/JSON/PDF 渲染且无泄漏。`npm test` 109 项 + build 通过（dist 出 `src/preview/index.html`）。
- 相关：[[m8-settings]]（buildBase/文件名）、[[m1-conversation-model]]（preface 字段）、[[m5-vector-pdf]]/[[m6-docx]]（preface 渲染点）。
