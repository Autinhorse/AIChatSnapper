---
name: m10-pdf-custom
description: M10 PDF 高度自定义 — 页面大小/边距/字号/深浅主题/目录TOC/元信息开关、Palette 调色板、设置深合并
metadata:
  type: project
---

# M10 — PDF 高度自定义（V0.11）

基于 pdfmake docDefinition 配置层，给 PDF 导出加预设 + 高级项。复用 M8 设置层 + Options 框架。

## 实现要点
- `PdfOptions`（doc-definition.ts）扩展：`pageSize('A4'|'LETTER')` / `margin('narrow'|'normal'|'wide')` / `fontSize(8–16)` / `theme('light'|'dark')` / `toc` / `headerMeta`。
- `doc-definition` 重构：
  - 模块级 `Palette`（LIGHT/DARK），`pal` 在 buildDocDefinition 开头按 theme 设定，块构建期所有取色走 `pal.*`（原来散落的色值常量收敛）。
  - `buildStyles(base)`：按 `base/10` 缩放 title/role/heading/paragraph 字号（默认 10pt）。
  - `MARGINS` 预设 + `PAGE_WIDTH`；`contentWidth = 页宽 - 左 - 右`（分隔线 canvas、TOC 跟随，不再硬编码 515）。
  - 深色：pdfmake `background: (page,size)=>({canvas:[rect 铺满 size.width×height, color: pal.bg]})` 每页铺底。
  - TOC：`content` 顶部插 `{toc:{title:{text:'目录',style:'tocTitle'}}}`；各「用户提问」角色行设 `tocItem:true`，文本=`角色　提问摘要(≤40字)`（`snippet()` 取首个文本块）。
  - `headerMeta:false` 隐藏来源/导出时间/模型行，保留标题。
- `Settings.pdf: PdfSettings`（嵌套）+ `DEFAULT_PDF_SETTINGS`；**loadSettings 深合并** `pdf: {...DEFAULT_PDF_SETTINGS, ...saved.pdf}`（浅合并会因旧存档缺新字段丢默认值——坑）。
- `buildNameBase` 形参收窄为 `Pick<Settings,'filenameTemplate'|'subdir'>`（Options 预览/background 都不必凑全 Settings）。
- 穿参：`background.doExportPdf(conv, subdir, base, pdf)` → `RENDER_PDF options:{version, ...pdf}` → offscreen `buildDocDefinition({...msg.options, font: CJK?NotoSansSC:Roboto, renderMath})`。offscreen 无需改（已 spread options）。
- Options 页 PDF 区：页面大小/边距/主题按钮 + 字号 range(8–16) + 目录/元信息 checkbox，防抖自动保存。

## 坑 / 边界
- **嵌套设置必须深合并**：`{...DEFAULT, ...saved}` 浅合并时，旧存档若无 `pdf` 或 pdf 缺字段会整体覆盖/丢默认 → 单独 `pdf: {...DEFAULT_PDF_SETTINGS, ...(saved.pdf??{})}`。
- 字体未开放任意选择（仅 Roboto/NotoSansSC 按 CJK 检测自动）——开放需打包更多字体 + fonttools 复测上下标安全集（见 latex-unicode 坑）。
- TOC 仅列用户提问；tocItem 文本即 TOC 显示文本（pdfmake 不支持显示/目录文本分离）→ 角色行直接带摘要。

## 验证
- `tests/pdf.test.ts` 加 M10 段（margin 预设、字号缩放、深色 background+text、toc 节点+tocItem、headerMeta 开关），共 16 项。`npm test` 100 项 + build 通过。
- 真实 offscreen 渲染（深色铺底、TOC 跳转、字号视觉）待冒烟。
- 相关：[[m5-vector-pdf]]（doc-definition 基础）、[[m8-settings]]（设置层 + Options）。
