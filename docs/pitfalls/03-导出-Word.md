# 避坑：导出 · 高保真 Word（docx） — AI Chat Snapper

> 改 docx 导出、Word 公式 PNG、图片内嵌、列表编号时读。
> 本文件是 CLAUDE.md §四 拆分而来；新踩的坑按 CLAUDE.md §五 规则【追加到本文件对应分类】，不再回写 CLAUDE.md。

## 本项目实战避坑（高保真 Word / docx / M6）

* **✅ docx 的 CJK 不需要内嵌/下载字体（与 PDF 路径相反）**：pdfmake 自己排版、不做字体内回退，所以 CJK 必须按需下载 Noto Sans SC 内嵌（M5）。但 **docx 只在 XML 里记字体名，真正字形由打开它的 Word 用本机字体回退渲染** → 中文「自动就有」，无需下载/内嵌。因此 docx 路径**不调 `degradeScripts`、用全量 `latexToUnicode(tex)`（不传 font）**——那套「按字体真实字形过滤上下标」是 pdfmake 缺字形方框专属的坑，docx 套用反而会把 Word 能渲染的漂亮 Unicode 也降级成 `^x`。**教训**：「字体字形降级」是渲染器是否自带字体回退决定的，pdfmake 要、docx/Word 不要，别跨格式照搬。已知边界：Mac/Linux 版 Word 的 East Asian 主题字体与 Windows 不同，未内嵌 → 字形可能略有差异（可接受；要像素一致须 docx 嵌字体，成本高，留后续）。

* **块公式 PNG 必须在 offscreen 预光栅化后再喂纯函数 builder**：`buildDocx` 要保持纯函数（无 DOM/canvas，vitest 可测），但 docx `ImageRun` 需要在构建时**同步**拿到 PNG 字节，而 SVG→PNG 光栅化（`Image.onload`+canvas）是**异步**的。解法同 PDF 的 `renderMath` 套路但更进一步：offscreen 先 `collectBlockMath` 收集全部块公式 LaTeX、**异步逐个光栅化成 PNG 存进 `Map<latex,png>`**，再把「同步查表函数 `tex=>map.get(tex)`」作为 `renderMath` 注入 builder。**别**想在 builder 内 `await`——那会污染纯函数层、也吃不进 ImageRun。`math-png.ts` 动态 import 隔离 MathJax（与 `pdf/math` 同样懒加载，vitest/MD 路径不拉）。

* **MathJax SVG 光栅化前要补回显式像素尺寸 + 黑色 currentColor**：`texToSvg` 为 pdfmake 把 SVG 的 `width/height/style` 都剥了、只留 viewBox（pdfmake 按 viewBox 缩放）。但 `Image`+canvas 光栅化需要 SVG 有**显式像素尺寸**否则渲染成默认 300×150 或 0。故 `math-png` 里按 viewBox 宽高比 + 显示 pt×(96/72)×SCALE 重新写回 `width/height`，并加 `style="color:#000"`（MathJax path 用 `currentColor` 填充，standalone 光栅化时若不指定可能不可见）。白底 fillRect 避免 Word 深色模式下黑字公式看不见。SCALE=3 超采样防发虚。

* **docx ImageRun v9 必须带 `type:'png'`**：`new ImageRun({ type:'png', data: Uint8Array, transformation:{width,height} })`——v9 的 `IImageOptions` 把 `type` 设为必填判别字段，漏了 TS 直接报错。`transformation` 宽高是**显示像素**（docx 按 96dpi 换 EMU），传超采样后的尺寸会让图变大，所以存「显示 px」而非「SCALE 后 px」。

* **有序列表「编号实例随用随建」才能每个列表从 1 重数**：docx 的编号靠 `Document.numbering.config[]` 里的 `reference` + 段落 `numbering:{reference,level}`。**多个有序列表若共用一个 reference 会连续计数**（第二个列表从上一个的末位 +1 继续）。解法：walker 每遇到一个有序 `ListBlock` 就 `ol-${counter++}` 生成**独立 reference**（各含一个 level0 DECIMAL 配置），该列表所有项用它 → 天然每列表重 1。嵌套有序子列表也各自新 reference + 段落左缩进体现层级（不用 docx 多级编号，省去跨 reference 的 level 协调）。无序列表用内置 `bullet:{level}`（原生支持层级缩进，无需 numbering）。


* **✅ 品牌页眉/页脚（V0.19.22）**：页眉 = 网站 logo+名 / 插件 logo+名（可点超链接），页脚 = TabStops 三段（左模型 · 中页号 · 右「原始链接」）。要点：
  * **页眉图标用 `ImageRun` + 文字用 `ExternalHyperlink`**：一个 `Header` 里一个 `Paragraph`，children 依次 `ImageRun(logo) + ExternalHyperlink(名→url)`，两组之间塞几个空格 `TextRun` 分隔。logo 缺失（offscreen 注入失败）则只放超链接文字、不崩。logo 字节复用既有 `DocxImage`（`image-data.ts` 同结构），由 offscreen `brand-assets.ts` 预解析（display 高 ~18px）注入——`buildDocx` 保持纯函数。
  * **页脚三段对齐用 `TabStops`，position 必须按真实内容宽算**：`tabStops:[{type:CENTER,position:W/2},{type:RIGHT,position:W}]` + children 间用 `	` 分隔。`W` = 页宽 − 左右页边距（twip）。**因此 section 要显式设 `size`**（本品锁 A4 `11906x16838`，content=11906−900−900=10106twip）——否则 docx 默认页宽未知、tab 落点错位。`TabStopPosition.MAX` 是为默认 Letter 内容宽设的常量，与自定义 900twip 边距不匹配，别用。
  * **有页眉时抬高 `page.margin.top` 并设 `margin.header`**：Word 默认 header 距顶 ~708twip、body top 720 会重叠 → 有品牌页眉时 top 抬到 1134、header 设 567（否则页眉压正文首行）。
  * **超链接样式跟随既有 `inlineRuns`**：`new TextRun({ color: C_LINK, underline: {} })`，不用 `style:'Hyperlink'`（那要文档预注册 Hyperlink 样式）。
  * **付费预留**：同 PDF，读 `BrandingConfig`（`shared/branding.ts`），免费版恒 `DEFAULT_BRANDING`；`header:false` 关页眉（连带不抬 margin、不出 `headers`）、`footer.show*` 关各段。

## 离屏渲染挂死（图片/SVG/公式光栅化无超时）

* **❌ 离屏 docx 渲染偶发卡到 90s 看门狗才报「离屏渲染 90s 无响应」**：根因是 `image-data.ts` 的 `loadImage` 与 `math-png.ts` 的 `rasterize` 都用 `new Image()` + `img.onload/onerror` 解码资源，但**没有超时兜底**。个别 data URL 图 / 内联 SVG 的 `Image` 在某些情况下**既不触发 onload 也不触发 onerror**（畸形字节 / 超大图 / 解码器卡住）→ 该 `await` 永久挂起 → 整个 `buildImageMap`/`buildSvgMap`/`buildMathMap` 卡死 → 直到 SW 的 `OFFSCREEN_TIMEOUT_MS=90s` 兜底才报错，体验是「转半天突然失败」。**注意**：EXPORT（普通 Word/PDF/图片）与 EXPORT_GDOCS 都先 `inlineImages` 再走同一套光栅化，故此坑不限 Google Docs，普通 Word 导出同样会中招。**正确替代**：给每个 `Image` 加 `setTimeout` 超时（本品 10s），超时即 resolve(null)/reject → 该资源降级为文本占位，不拖垮整篇导出。
* **排查口诀**：报「离屏渲染 90s 无响应」先看是否含图/SVG/公式的对话；offscreen 控制台（chrome://extensions → 该扩展 → 检查视图 offscreen）会打印各步日志，定位卡在哪个 build*Map。transient（离屏文档被网络事件回收）则直接重试即可——错误文案末尾「请重试」即此意。

## 画廊/连续多图排版（用内联多图，别用表格）

* **连续多图画廊：用单段落内联多图 + 每 N 张强制换行，别用表格**：`doc-builder.ts` `blocksToParas` 检测连续可嵌入图（data URL 且 renderImage 解析成功）≥2 张 → `galleryToParas`：一个居中 `Paragraph`，children 依次塞 `ImageRun`，每图缩到 `targetW=DOCX_CONTENT_PX/perRow`（1–3 一行/4 张 2×2/≥5 每行 3，同 PDF），**每满 perRow 张插一个 `new TextRun({break:1})` 强制换行**、行内图间塞空格。**Google Docs 走同一 `buildDocx` → 自动一并生效**。
* **❌ 画廊曾用无边框表格 → Google Docs 转换丢图**：Word 端无边框表格 + 图片单元格正常，但 **Google Docs 的 docx→GoogleDoc 转换会丢掉表格内的图片**（生成的 Doc 该处空白/只剩零碎文字）。根因是 Google 转换器对表格内嵌图、百分比列宽支持差。正确替代：画廊改纯内联 `ImageRun`（不进表格）——Google Docs 对内联图转换最可靠。

## Google Docs 转换：表格必须用绝对列宽（twip），不认百分比

* **❌ `Table` 用 `width:{type:PERCENTAGE}` + cell 无显式宽 → Google Docs 把每列压成「1 字/行」细条**：Word/PDF 认百分比表宽所以正常，但 **Google Docs 的 docx→GoogleDoc 转换忽略百分比、把列宽算成最小值**（每个字单独换行，整张表挤成左侧一道竖条）。正确替代（`renderTable`）：给【绝对列宽 twip】——`colW=Math.floor(A4_CONTENT_TWIP/cols)`，`Table.columnWidths=Array(cols).fill(colW)` + `width:{size:colW*cols,type:DXA}` + 每个 `TableCell.width:{size:colW,type:DXA}`。三端（Word/PDF/Google Docs）都正常。
* **要点**：凡是要兼顾 Google Docs 的 docx，表格一律用 DXA 绝对宽 + tblGrid；图片一律走内联、别塞表格单元格。这是 docx→GoogleDoc 转换器的两条硬限制。
