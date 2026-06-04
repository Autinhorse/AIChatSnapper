# 避坑：导出 · 高保真 Word（docx） — AI Chat Snapper

> 改 docx 导出、Word 公式 PNG、图片内嵌、列表编号时读。
> 本文件是 CLAUDE.md §四 拆分而来；新踩的坑按 CLAUDE.md §五 规则【追加到本文件对应分类】，不再回写 CLAUDE.md。

## 本项目实战避坑（高保真 Word / docx / M6）

* **✅ docx 的 CJK 不需要内嵌/下载字体（与 PDF 路径相反）**：pdfmake 自己排版、不做字体内回退，所以 CJK 必须按需下载 Noto Sans SC 内嵌（M5）。但 **docx 只在 XML 里记字体名，真正字形由打开它的 Word 用本机字体回退渲染** → 中文「自动就有」，无需下载/内嵌。因此 docx 路径**不调 `degradeScripts`、用全量 `latexToUnicode(tex)`（不传 font）**——那套「按字体真实字形过滤上下标」是 pdfmake 缺字形方框专属的坑，docx 套用反而会把 Word 能渲染的漂亮 Unicode 也降级成 `^x`。**教训**：「字体字形降级」是渲染器是否自带字体回退决定的，pdfmake 要、docx/Word 不要，别跨格式照搬。已知边界：Mac/Linux 版 Word 的 East Asian 主题字体与 Windows 不同，未内嵌 → 字形可能略有差异（可接受；要像素一致须 docx 嵌字体，成本高，留后续）。

* **块公式 PNG 必须在 offscreen 预光栅化后再喂纯函数 builder**：`buildDocx` 要保持纯函数（无 DOM/canvas，vitest 可测），但 docx `ImageRun` 需要在构建时**同步**拿到 PNG 字节，而 SVG→PNG 光栅化（`Image.onload`+canvas）是**异步**的。解法同 PDF 的 `renderMath` 套路但更进一步：offscreen 先 `collectBlockMath` 收集全部块公式 LaTeX、**异步逐个光栅化成 PNG 存进 `Map<latex,png>`**，再把「同步查表函数 `tex=>map.get(tex)`」作为 `renderMath` 注入 builder。**别**想在 builder 内 `await`——那会污染纯函数层、也吃不进 ImageRun。`math-png.ts` 动态 import 隔离 MathJax（与 `pdf/math` 同样懒加载，vitest/MD 路径不拉）。

* **MathJax SVG 光栅化前要补回显式像素尺寸 + 黑色 currentColor**：`texToSvg` 为 pdfmake 把 SVG 的 `width/height/style` 都剥了、只留 viewBox（pdfmake 按 viewBox 缩放）。但 `Image`+canvas 光栅化需要 SVG 有**显式像素尺寸**否则渲染成默认 300×150 或 0。故 `math-png` 里按 viewBox 宽高比 + 显示 pt×(96/72)×SCALE 重新写回 `width/height`，并加 `style="color:#000"`（MathJax path 用 `currentColor` 填充，standalone 光栅化时若不指定可能不可见）。白底 fillRect 避免 Word 深色模式下黑字公式看不见。SCALE=3 超采样防发虚。

* **docx ImageRun v9 必须带 `type:'png'`**：`new ImageRun({ type:'png', data: Uint8Array, transformation:{width,height} })`——v9 的 `IImageOptions` 把 `type` 设为必填判别字段，漏了 TS 直接报错。`transformation` 宽高是**显示像素**（docx 按 96dpi 换 EMU），传超采样后的尺寸会让图变大，所以存「显示 px」而非「SCALE 后 px」。

* **有序列表「编号实例随用随建」才能每个列表从 1 重数**：docx 的编号靠 `Document.numbering.config[]` 里的 `reference` + 段落 `numbering:{reference,level}`。**多个有序列表若共用一个 reference 会连续计数**（第二个列表从上一个的末位 +1 继续）。解法：walker 每遇到一个有序 `ListBlock` 就 `ol-${counter++}` 生成**独立 reference**（各含一个 level0 DECIMAL 配置），该列表所有项用它 → 天然每列表重 1。嵌套有序子列表也各自新 reference + 段落左缩进体现层级（不用 docx 多级编号，省去跨 reference 的 level 协调）。无序列表用内置 `bullet:{level}`（原生支持层级缩进，无需 numbering）。

