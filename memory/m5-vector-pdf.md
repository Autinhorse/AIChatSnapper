# M5 — 矢量 PDF 本地导出（V0.6，🏆 杀手功能）

## 架构
- **Offscreen Document**（`chrome.offscreen`，权限 `offscreen`）渲染 PDF：SW 无 DOM、无 `URL.createObjectURL`，offscreen 两者都有 + 能下大文件。
- 流程：Popup → SW `ensureOffscreen`+`doExportPdf` → offscreen `RENDER_PDF` → pdfmake `getBlob` → blob URL → SW `chrome.downloads`。
- offscreen html 在 `vite.config` `build.rollupOptions.input` 显式登记（@crxjs 不自动发现）。
- 文件：`offscreen/{index.html,main.ts}`、`shared/pdf/{doc-definition,math}.ts`、`shared/{inline,highlight,cjk}.ts`。

## pdfmake
- **锁 0.2.23 exact**（0.3.x 无预构建浏览器包，要 bundle 源码+node polyfill；0.2.x 有自包含 UMD `build/pdfmake.js`）。
- `browser` 字段是字符串 → vite 深路径解析失败 → `resolve.alias` 锚 `pdfmake/build/pdfmake.js`+`vfs_fonts.js` 到绝对路径。
- **getBlob 是回调式**（`getBlob(cb)`），@types 的 Promise 签名是错的 → 用回调 + cast。
- `doc-definition.ts` 纯函数（model→docDefinition），可 vitest 测；`inline.ts`(parseInline 粗斜码链接，Word M6 复用)、`highlight.ts`(highlight.js→着色 run，全量 hljs 含 powershell)、`cjk.ts`(检测 CJK)。

## CJK 字体（方案 A：按需下载+缓存）
- 检测对话含 CJK 才下载 Noto Sans SC R+B（offscreen `fetch` jsDelivr expo-google-fonts 真 TTF，带 CORS）→ CacheStorage → 之后离线。纯拉丁永不下载。
- Noto Sans SC 含 Latin+CJK → 含 CJK 时整篇用它（pdfmake 无字体内回退）。
- **离线承诺微调**：核心导出+拉丁离线、零上传；CJK/阿语字体首次按需下载并缓存（仅公共字体、无用户数据）。

## 🏆 ToUnicode 计数 bug（最重大的坑）
- `@foliojs-fork/pdfkit` `toUnicodeCmap`：>256 字形按 256 分块成多段 `bfrange`，却硬编码 `1 beginbfrange`。
- poppler 宽容（读全部），**Chrome/Adobe 严格 → 拒绝整张 CMap → 全文（含英文）复制乱码、搜不到**。现象：≤256 字形正常、更大全乱码；显示正常但复制废。
- 修复：`1`→`${ranges.length}`，**patch-package** 补 `pdfmake/build/pdfmake.js`（offscreen 用）+ `@foliojs-fork/pdfkit`，`postinstall: patch-package` CI 重打。patches/ 已入库。
- **教训**：显示正常 ≠ 文本层正常；CJK PDF 必验复制/搜索；**poppler/pdftotext 太宽容、不能当 Chrome/Adobe 兼容判据**（它用字体 cmap 兜底掩盖坏 CMap）。

## MathJax 公式
- `mathjax-full` liteAdaptor（无 DOM）`texToSvg`；vite `define PACKAGE_VERSION`（否则 js/ require 缺失文件）。
- SVG 用 ex 单位+viewBox → 剥 ex 的 width/height/style、按 viewBox 宽算 pt 传 pdfmake `{svg,width}`。
- 经 `opts.renderMath` 回调注入（doc-definition 不静态 import mathjax → 测试不拉它）。
- **inline `$..$` 在 PDF 仍是文本**（pdfmake 不支持行内 SVG）；块公式才矢量。

## 性能（发布门槛达标）
- 520 条消息（260 代码块高亮 + CJK + 表格）：buildDocDefinition 37ms + pdfmake 渲染 560ms ≈ 0.6s / 0.7MB。pdfkit 渲染是瓶颈但 sub-second。
- offscreen 包 ~5MB（gzip 2MB，含 pdfmake+hljs+mathjax，PDF 导出时才加载）。

## 待真实冒烟
- offscreen 实际渲染（公式视觉尺寸、代码色、表格）、超大文件 blob 下载。已确认：CJK 复制/搜索（修复后）、520 轮 perf。
