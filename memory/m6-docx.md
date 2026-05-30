---
name: m6-docx
description: M6 高保真 Word (.docx) 导出 — docx 9.x、offscreen Packer、块公式 PNG 预光栅化、CJK 靠 Word 回退不内嵌
metadata:
  type: project
---

# M6 — 高保真 Word (.docx) 导出（V0.7）

`docx`(9.7.x) 在 offscreen `Packer.toBlob(doc)` → Blob URL → SW `chrome.downloads` 落盘。复用 M5 的 highlight/inline/MathJax 地基，导出层与平台依旧解耦（只新增 serializer 分支 + 一条 offscreen 渲染路径）。

## 架构分层（镜像 PDF）
- `src/shared/docx/doc-builder.ts`：**纯函数** `buildDocx(conv, opts): Document`，无 DOM/canvas → vitest 可测。覆盖 paragraph/heading/code/list/table/quote/image/math/thinking/html 全块型。复用 `parseInline`(内联富文本)、`highlightToRuns`(代码着色)、`latexToUnicode`(行内公式)。
- `src/shared/docx/math-png.ts`：**仅 offscreen**（用 `Image`+canvas）。`texToPng(latex)`：复用 `pdf/math` 的 `texToSvg` → 补回显式像素尺寸 → canvas 光栅化为 PNG。offscreen 动态 import 隔离 MathJax（vitest/MD 路径不拉）。
- `src/offscreen/main.ts` `renderDocx`：`collectBlockMath` 收集全部块公式 → 异步逐个 `texToPng` 存 `Map<latex,png>`（按 LaTeX 去重）→ 把同步查表 `tex=>map.get(tex)` 作为 `renderMath` 注入 `buildDocx` → `Packer.toBlob`。
- `background.doExportDocx` + `messages.OffscreenRequest` 加 `RENDER_DOCX`/`DocxRenderedResponse`；`serializers/index` `ExportFormat` 加 `'docx'`（二进制，不在 `TextFormat`）；Popup 加 Word 档（grid-cols-5）。

## 关键决策与坑（详见 CLAUDE.md §四 Word 节）
- **公式**：块级 MathJax→SVG→PNG 内嵌（`ImageRun`，居中）；行内 `$..$` 转 Unicode 文本（按拍板，不做行内图片——基线对齐麻烦+图多）。
- **CJK 不内嵌字体**：docx 只记字体名，Word 本机字体回退渲染中文 → 不下载/不内嵌（与 pdfmake 内嵌路径相反）。故 **docx 不做 `degradeScripts`、用全量 `latexToUnicode`**（字形降级是 pdfmake 缺回退专属）。
- **块公式 PNG 须 offscreen 预光栅化**：`ImageRun` 构建时要同步拿 PNG 字节，而光栅化异步 → 预渲染成 Map 再同步查表注入纯函数 builder，绝不在 builder 内 await。
- **SVG 光栅化前补回显式 px 尺寸 + `style="color:#000"` + 白底**：texToSvg 为 pdfmake 剥了 width/height，Image 光栅化需要显式尺寸；MathJax path 用 currentColor → 需指定黑色；白底防 Word 深色模式不可见；SCALE=3 防发虚。
- **ImageRun v9 必填 `type:'png'`**；`transformation` 用显示 px（非 SCALE 后 px）。
- **有序列表编号实例随用随建**：每个有序 `ListBlock` 生成独立 `ol-${n}` reference → 每列表从 1 重数（共用 reference 会连续计数）。无序用内置 `bullet:{level}`。

## 验证 / 边界
- `tests/docx.test.ts`（9 项）：全块型 `Packer.toBuffer` 非空不抛、math 降级 vs PNG 内嵌、`runsToLines` 切行。`npm test` 73 项通过、`npm run build` 通过。
- 已知边界：图片块暂以链接占位（真实内嵌待切片）；Mac/Linux Word 的 East Asian 主题字体可能与 Win 不同（未内嵌字体）；offscreen 实际 .docx 渲染（公式 PNG 视觉、Word 打开保真）**待真实页面冒烟**。
- 相关：[[m5-vector-pdf]]（共享 MathJax/highlight/inline 与 offscreen 套路）、[[bump-patch-every-change]]。
