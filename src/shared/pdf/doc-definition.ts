// ConversationModel → pdfmake docDefinition（纯函数，无 DOM，可 vitest 测）。
// pdfmake 在 offscreen 里据此渲染矢量 PDF（文字可选可搜）。
// M10：PDF 高度自定义——页面大小 / 边距预设 / 基础字号 / 深浅主题 / 目录(TOC) / 来源时间元信息开关。
// 代码高亮、CJK 字体、公式 SVG、行内 Unicode 降级见各 import。

import type { Content, StyleDictionary, TDocumentDefinitions } from 'pdfmake/interfaces'
import type {
  CodeBlock,
  Conversation,
  ContentBlock,
  ListBlock,
  Message,
  QuoteBlock,
  TableBlock,
} from '@/shared/conversation'
import { platformName, roleLabel } from '@/shared/serializers/common'
import { exportLabels, type ExportLabels } from '@/shared/export-i18n'
import type { LocaleCode } from '@/shared/i18n'
import { DEFAULT_BRANDING, SIGNATURE, type BrandingConfig, type BrandLink } from '@/shared/branding'
import { parseInline } from '@/shared/inline'
import { highlightToRuns } from '@/shared/highlight'
import { latexToUnicode, degradeScripts } from '@/shared/latex-unicode'
import { degradeEmoji } from '@/shared/emoji'
import { hasCJK } from '@/shared/cjk'

/** LaTeX → SVG 渲染器（由 offscreen 注入 MathJax 实现；不传则公式降级为文本）。 */
export type MathRenderer = (latex: string, display: boolean) => { svg: string; width: number } | null

export type PageSize = 'A4' | 'LETTER'
export type MarginPreset = 'narrow' | 'normal' | 'wide'
export type PdfTheme = 'light' | 'dark'

export interface PdfOptions {
  /** 页面大小，默认 A4。 */
  pageSize?: PageSize
  /** 页边距预设，默认 normal。 */
  margin?: MarginPreset
  /** 正文基础字号(pt)，默认 10；标题/角色等按比例缩放。 */
  fontSize?: number
  /** 深浅主题，默认 light。 */
  theme?: PdfTheme
  /** 是否生成目录（TOC，列出各「用户提问」可跳转），默认 false。 */
  toc?: boolean
  /** 是否显示文档头的「来源 / 导出时间 / 模型」元信息，默认 true。 */
  headerMeta?: boolean
  /** 默认字体名（pdfmake fonts 中已注册的）。含 CJK 时 offscreen 传 'NotoSansSC'，否则 'Roboto'。 */
  font?: string
  /** 等宽字体（'Mono'=JetBrainsMono）是否已注册。true 时纯 ASCII 代码块用等宽，框线表/缩进对齐。 */
  monoFont?: boolean
  /** 公式渲染器。offscreen 注入 MathJax；省略则 math 块降级为 LaTeX 文本。 */
  renderMath?: MathRenderer
  /** 扩展版本号，打进页脚便于确认渲染所用代码版本（诊断用）。 */
  version?: string
  /** 品牌页眉/页脚（M-branding）。logo 为 offscreen 注入的 data URL；缺则降级为纯文字链接。 */
  brand?: PdfBrand
  /** 导出内容语言（角色名/来源/页脚等标签本地化）。默认 'en'。 */
  locale?: LocaleCode
}

/** 品牌 logo（data URL，offscreen 注入）+ 配置（缺省 DEFAULT_BRANDING；付费版可传自定义）。 */
export interface PdfBrand {
  website?: string
  plugin?: string
  config?: BrandingConfig
}

interface Palette {
  /** 页背景（深色主题用；浅色 undefined=白）。 */
  bg?: string
  text: string
  muted: string
  rule: string
  link: string
  code: string
  codeBg: string
  codeFg: string
  roleUser: string
  roleAssistant: string
}
const LIGHT: Palette = {
  text: '#111827', muted: '#6b7280', rule: '#e5e7eb', link: '#2563eb',
  code: '#b91c1c', codeBg: '#f3f4f6', codeFg: '#24292e', roleUser: '#047857', roleAssistant: '#1d4ed8',
}
const DARK: Palette = {
  bg: '#0b1220', text: '#e5e7eb', muted: '#9ca3af', rule: '#374151', link: '#60a5fa',
  code: '#fca5a5', codeBg: '#1f2937', codeFg: '#e5e7eb', roleUser: '#34d399', roleAssistant: '#93c5fd',
}

const PAGE_WIDTH: Record<PageSize, number> = { A4: 595.28, LETTER: 612 }
const MARGINS: Record<MarginPreset, [number, number, number, number]> = {
  narrow: [28, 28, 28, 40],
  normal: [40, 40, 40, 50],
  wide: [64, 56, 64, 64],
}

// buildDocDefinition 同步执行、单线程；用模块级变量在块构建期传递状态，避免逐层穿参。
let currentMath: MathRenderer | undefined
let currentFont: string | undefined
let currentMono = false // 'Mono'（等宽）字体是否已注册可用
let pal: Palette = LIGHT
let contentWidth = 515
let currentToc = false
let L: ExportLabels = exportLabels('en') // 当前导出语言的标签集（在 buildDocDefinition 入口设置）
let currentLocale: LocaleCode = 'en'

// 原文文本 → PDF 文本层：先按字体降级 emoji（✅→✓、剔除 astral emoji），再降级字面上下标。
// 两者都是「字体缺字形 → 方框」的护栏，凡对话原文进入 PDF 文本层都要过一遍。
function pdfSafe(text: string): string {
  return degradeScripts(degradeEmoji(text, currentFont), currentFont)
}

/** 内联 Markdown → pdfmake 文本 run 数组。 */
function inline(text: string): Content[] {
  return parseInline(text).map((r): Content => {
    if (r.link) return { text: pdfSafe(r.text), link: r.link, color: pal.link, decoration: 'underline' }
    // 行内公式：pdfmake 无法在文本流中嵌 SVG → LaTeX 转 Unicode 近似（ℏ/Ψ/Ĥ/²…）+ 斜体（保留粗体）。
    if (r.math) return { text: latexToUnicode(r.text, currentFont), italics: true, bold: r.bold }
    return {
      // 对话原文里字面书写的 Unicode 上下标（如 ChatGPT 写的 m₁/H₂O）按字体降级，免缺字形方框。
      text: pdfSafe(r.text),
      bold: r.bold,
      italics: r.italic,
      color: r.code ? pal.code : undefined,
    }
  })
}

// 给 MathJax SVG 注入填充色：根 <svg> 加 fill（子 path 无显式 fill 时继承）+ 把 currentColor 替换为该色。
// svg-to-pdfkit 不解析 currentColor（默认黑）→ 深色主题公式黑底黑字几乎看不见，故按主题文字色着色。
function colorizeSvg(svg: string, color: string): string {
  return svg.replace(/currentColor/g, color).replace(/<svg\b/, `<svg fill="${color}"`)
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function listToContent(list: ListBlock): Content {
  const items: Content[] = list.items.map((it) => {
    const head: Content = { text: inline(it.text) }
    if (it.sublist) return { stack: [head, listToContent(it.sublist)] }
    return head
  })
  return list.ordered ? { ol: items } : { ul: items }
}

function tableToContent(t: TableBlock): Content {
  const cols = Math.max(t.headers.length, ...t.rows.map((r) => r.length), 1)
  const pad = (a: string[]): string[] => {
    const c = a.slice()
    while (c.length < cols) c.push('')
    return c
  }
  const body: Content[][] = []
  if (t.headers.length) body.push(pad(t.headers).map((h): Content => ({ text: inline(h), bold: true })))
  t.rows.forEach((r) => body.push(pad(r).map((c): Content => ({ text: inline(c) }))))
  if (body.length === 0) body.push([{ text: '' }])
  return {
    table: { headerRows: t.headers.length ? 1 : 0, widths: Array<string>(cols).fill('*'), body },
    layout: 'lightHorizontalLines',
    margin: [0, 4, 0, 8],
  }
}

function codeToContent(b: CodeBlock): Content {
  const stack: Content[] = []
  if (b.language) stack.push({ text: b.language, color: pal.muted, fontSize: 8, margin: [0, 0, 0, 2] })
  // 等宽字体（含框线字形）让代码缩进 / ASCII 框线表逐列对齐。但 JetBrainsMono 无 CJK 字形 →
  // 含中文的代码块仍用默认字体（NotoSansSC，比例但能渲染中文）；纯 ASCII 代码才切等宽。
  const codeFont = currentMono && !hasCJK(b.code) ? 'Mono' : currentFont
  // 语法高亮 → 着色 run。未知语言降级为无色单 run（用正文色）。
  // 代码里的 emoji（如 ASCII 框线表中的国旗 🇦🇷）同样缺字形 → 按代码字体过 degradeEmoji，避免方框。
  // 不调 degradeScripts：代码语义里的上下标极罕见，保留原文更稳。
  const runs: Content[] = highlightToRuns(b.code, b.language).map((r) => ({
    text: degradeEmoji(r.text, codeFont),
    color: r.color ?? pal.codeFg,
    preserveLeadingSpaces: true,
  }))
  stack.push({ text: runs, fontSize: 9, lineHeight: 1.2, font: codeFont })
  return {
    table: { widths: ['*'], body: [[{ stack, margin: [6, 6, 6, 6] }]] },
    layout: { fillColor: () => pal.codeBg, hLineWidth: () => 0, vLineWidth: () => 0 },
    margin: [0, 4, 0, 8],
  }
}

function quoteToContent(b: QuoteBlock): Content {
  return {
    table: { widths: ['*'], body: [[{ stack: blocksToContent(b.blocks), margin: [8, 2, 0, 2], color: pal.muted }]] },
    layout: {
      hLineWidth: () => 0,
      vLineWidth: (i: number) => (i === 0 ? 2 : 0),
      vLineColor: () => pal.rule,
    },
    margin: [0, 4, 0, 8],
  }
}

function blockToContent(b: ContentBlock): Content {
  switch (b.type) {
    case 'paragraph':
      return { text: inline(b.text), style: 'paragraph' }
    case 'heading':
      return { text: inline(b.text), style: `h${b.level}` }
    case 'code':
      return codeToContent(b)
    case 'list':
      return { ...(listToContent(b) as object), margin: [0, 2, 0, 6] } as Content
    case 'quote':
      return quoteToContent(b)
    case 'table':
      return tableToContent(b)
    case 'image':
      // content script 已把可取到的图片抓成 data URL（inline-images）→ 直接嵌入，fit 等比缩放至页宽内。
      if (/^data:image\//i.test(b.src)) {
        return { image: b.src, fit: [contentWidth, 600], margin: [0, 6, 0, 8] }
      }
      // 取不到字节（跨域无 CORS / blob / 超限）→ 退回链接占位。🖼 astral emoji 经 degradeEmoji 剔除。
      return { text: pdfSafe(`🖼 ${b.alt || L.image}`).trimStart() || L.image, link: b.src, color: pal.link, style: 'paragraph' }
    case 'math': {
      const r = currentMath?.(b.latex, true)
      // ❌ MathJax SVG 默认黑色填充（currentColor 在 svg-to-pdfkit 里解析为黑）→ 深色主题上几乎不可见。
      // 注入主题文字色（浅色主题≈黑、深色主题≈浅），公式跟随正文颜色。
      if (r) return { svg: colorizeSvg(r.svg, pal.text), width: r.width, margin: [0, 6, 0, 8] }
      return { text: latexToUnicode(b.latex, currentFont), italics: true, color: pal.muted, style: 'paragraph' }
    }
    case 'svg':
      // 内联 SVG → pdfmake 原生 svg 节点【真矢量】嵌入（同公式走 svg-to-pdfkit），fit 等比缩至页宽内。
      // 不重着色：内容 SVG 自带配色（与公式的 currentColor 不同）。渲染失败由 offscreen getBlob 兜底报错。
      return { svg: b.svg, fit: [contentWidth, 700], margin: [0, 6, 0, 8] }
    case 'thinking':
      return {
        stack: [{ text: L.thinking, color: pal.muted, italics: true, margin: [0, 0, 0, 2] }, ...blocksToContent(b.blocks)],
        margin: [0, 2, 0, 6],
      }
    case 'html':
      return { text: pdfSafe(stripTags(b.html)), style: 'paragraph' }
  }
}

function isEmbeddableImage(b: ContentBlock): b is Extract<ContentBlock, { type: 'image' }> {
  return b.type === 'image' && /^data:image\//i.test(b.src)
}

// 多张连续可嵌入图（页面里的画廊/网格，如双缝实验的一排示意图）→ 按【行】排版：每行 N 张等宽缩略图，
// 而非逐张 fit 到整页宽、竖着堆成一长串（页面上是一排 3 张，旧逻辑会变成 5 张各占满页宽）。
// 单张图仍走 blockToContent 的整页等比缩放（不改既有体验）。
function galleryToContent(srcs: string[]): Content {
  const GAP = 6
  const n = srcs.length
  const perRow = n <= 3 ? n : n === 4 ? 2 : 3 // 1–3 张一行铺开；4 张 2×2；≥5 张每行 3 张（5→3+2）
  const cellW = (contentWidth - GAP * (perRow - 1)) / perRow
  const rows: Content[] = []
  for (let i = 0; i < n; i += perRow) {
    const slice = srcs.slice(i, i + perRow)
    rows.push({
      // 固定列宽 cellW + fit 到 cellW 方框：横图按宽缩成缩略图、竖图按高，绝不放大铺满页宽；末行不足则左对齐。
      columns: slice.map((src) => ({ image: src, fit: [cellW, cellW], width: cellW }) as Content),
      columnGap: GAP,
    } as Content)
  }
  return { stack: rows, margin: [0, 6, 0, 8] }
}

function blocksToContent(blocks: ContentBlock[]): Content[] {
  const out: Content[] = []
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i]
    if (isEmbeddableImage(b)) {
      const run: string[] = []
      while (i < blocks.length && isEmbeddableImage(blocks[i])) {
        run.push((blocks[i] as Extract<ContentBlock, { type: 'image' }>).src)
        i++
      }
      i-- // for 循环会再 ++，回退一位指向 run 的最后一张
      out.push(run.length >= 2 ? galleryToContent(run) : blockToContent(b))
      continue
    }
    out.push(blockToContent(b))
  }
  return out
}

/** 取消息首段文本做 TOC 条目摘要（≤40 字）。 */
function snippet(m: Message): string {
  for (const b of m.content) {
    const t = 'text' in b ? b.text : b.type === 'code' ? b.code : ''
    const s = pdfSafe(t.replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim())
    if (s) return s.length > 40 ? `${s.slice(0, 40)}…` : s
  }
  return ''
}

function messageToContent(m: Message): Content[] {
  // TOC 开启时，把每条「用户提问」作为可跳转目录项（文本=角色+提问摘要）。
  const head: Content =
    currentToc && m.role === 'user'
      ? { text: `${roleLabel(m.role, currentLocale)}　${snippet(m)}`, style: 'roleUser', tocItem: true, tocStyle: { fontSize: 9, color: pal.text } }
      : { text: roleLabel(m.role, currentLocale), style: m.role === 'user' ? 'roleUser' : 'roleAssistant' }
  return [
    head,
    ...blocksToContent(m.content),
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: contentWidth, y2: 0, lineColor: pal.rule }], margin: [0, 8, 0, 10] },
  ]
}

function buildStyles(base: number): StyleDictionary {
  const f = base / 10 // 相对默认 10pt 的缩放因子
  const r = (n: number): number => Math.round(n * f)
  return {
    title: { fontSize: r(18), bold: true, color: pal.text, margin: [0, 0, 0, 4] },
    meta: { fontSize: r(9), color: pal.muted },
    tocTitle: { fontSize: r(14), bold: true, color: pal.text, margin: [0, 0, 0, 6] },
    roleUser: { fontSize: r(11), bold: true, color: pal.roleUser, margin: [0, 4, 0, 4] },
    roleAssistant: { fontSize: r(11), bold: true, color: pal.roleAssistant, margin: [0, 4, 0, 4] },
    paragraph: { fontSize: r(10), margin: [0, 0, 0, 6], lineHeight: 1.35 },
    h1: { fontSize: r(16), bold: true, color: pal.text, margin: [0, 6, 0, 4] },
    h2: { fontSize: r(14), bold: true, color: pal.text, margin: [0, 6, 0, 4] },
    h3: { fontSize: r(12), bold: true, color: pal.text, margin: [0, 4, 0, 3] },
    h4: { fontSize: r(11), bold: true, color: pal.text, margin: [0, 4, 0, 3] },
    h5: { fontSize: r(10), bold: true, color: pal.text, margin: [0, 4, 0, 2] },
    h6: { fontSize: r(10), bold: true, color: pal.muted, margin: [0, 4, 0, 2] },
  }
}

export function buildDocDefinition(conv: Conversation, opts: PdfOptions = {}): TDocumentDefinitions {
  currentMath = opts.renderMath
  currentFont = opts.font
  currentMono = opts.monoFont ?? false
  pal = opts.theme === 'dark' ? DARK : LIGHT
  currentToc = opts.toc ?? false
  currentLocale = opts.locale ?? 'en'
  L = exportLabels(currentLocale)
  const base = opts.fontSize ?? 10
  const pageSize: PageSize = opts.pageSize ?? 'A4'
  const margins = MARGINS[opts.margin ?? 'normal']
  contentWidth = PAGE_WIDTH[pageSize] - margins[0] - margins[2]

  // ── 品牌页眉/页脚 ──────────────────────────────────────────────
  const brand = opts.brand
  const bcfg = brand?.config ?? DEFAULT_BRANDING
  // pdfmake images 字典：logo 存一次、按名引用（页眉每页重复，避免逐页重嵌膨胀）。
  const images: Record<string, string> = {}
  if (brand?.website) images.brandWebsite = brand.website
  if (brand?.plugin) images.brandPlugin = brand.plugin
  const showHeader = bcfg.header !== false
  const HEADER_RESERVE = 24 // 顶部为 running 页眉让位的额外边距(pt)
  const pageMargins: [number, number, number, number] = showHeader
    ? [margins[0], margins[1] + HEADER_RESERVE, margins[2], margins[3]]
    : margins

  // 页眉为一句「Generated by {插件icon} 插件名 from {网站icon} 网站名」，左对齐。
  // 各 run 是独立 column（width:'auto' 贴合内容），靠 columnGap + 连接词额外左右边距拉开间距。
  const HEADER_ICON = 10 // logo 宽(pt)，与 8pt 文字相称（不抢眼）
  // text top margin≈(icon−字高)/2，让文字与 icon 竖直居中。mid 词左右额外边距 → 两组间留更大空隙。
  const signWord = (text: string, gap = 0): Content => ({ text, fontSize: 8, color: pal.muted, width: 'auto', margin: [gap, 1, gap, 0] } as Content)
  /** 页眉里一组「logo + 名（链接）」。logo 缺失则只出文字链接。 */
  const brandRun = (imgName: string | undefined, link: BrandLink): Content[] => {
    const runs: Content[] = []
    if (imgName && images[imgName]) runs.push({ image: imgName, width: HEADER_ICON, margin: [0, 0, 0, 0] })
    runs.push({ text: link.name, link: link.url, color: pal.link, fontSize: 8, width: 'auto', margin: [0, 1, 0, 0] } as Content)
    return runs
  }

  const header: Content[] = [{ text: pdfSafe(conv.title), style: 'title' }]
  if (opts.headerMeta !== false) {
    header.push({ text: `${platformName(conv.platform, currentLocale)} · ${conv.url}`, style: 'meta' })
    header.push({ text: `${L.exportTime} ${conv.capturedAt}${conv.model ? ` · ${L.model} ${conv.model}` : ''}`, style: 'meta' })
  }
  header.push({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: contentWidth, y2: 0, lineColor: pal.rule }], margin: [0, 8, 0, 12] })

  const preface: Content[] = conv.preface?.trim()
    ? [
        ...conv.preface
          .trim()
          .split(/\n{2,}/)
          .map((p): Content => ({ text: inline(p.trim()), style: 'paragraph', italics: true, color: pal.muted })),
        { canvas: [{ type: 'line', x1: 0, y1: 0, x2: contentWidth, y2: 0, lineColor: pal.rule }], margin: [0, 6, 0, 12] },
      ]
    : []
  const toc: Content[] = opts.toc
    ? [{ toc: { title: { text: L.toc, style: 'tocTitle' } }, margin: [0, 0, 0, 16] }]
    : []
  const body: Content[] = conv.messages.flatMap(messageToContent)

  const def: TDocumentDefinitions = {
    pageSize,
    pageMargins,
    info: { title: conv.title, creator: 'AI Chat Snapper' },
    content: [...header, ...preface, ...toc, ...body],
    styles: buildStyles(base),
    defaultStyle: { font: opts.font ?? 'Roboto', fontSize: base, lineHeight: 1.3, color: pal.text },
    // 页脚：左=模型 · 中=页号(+淡色版本号诊断) · 右=「原始链接」短标签（避免长 URL 挤版面）。
    footer: (currentPage: number, pageCount: number): Content => {
      const f = bcfg.footer
      const center: Content[] = []
      if (f.showPageNumber) {
        center.push({ text: `${currentPage} / ${pageCount}`, color: pal.muted })
        if (opts.version) center.push({ text: `  v${opts.version}`, color: pal.rule })
      }
      return {
        columns: [
          { text: f.showModel && conv.model ? `${L.model} ${pdfSafe(conv.model)}` : '', width: '*', alignment: 'left', color: pal.muted },
          { text: center, width: 'auto', alignment: 'center' },
          f.showSourceLink && conv.url
            ? { text: L.originalLink, link: conv.url, width: '*', alignment: 'right', color: pal.link }
            : { text: '', width: '*' },
        ],
        fontSize: 8,
        margin: [pageMargins[0], 8, pageMargins[2], 0],
      }
    },
  }
  if (Object.keys(images).length) def.images = images
  // 页眉（每页重复）：整句「Generated by {插件} from {网站}」左对齐（末尾 '*' 把余宽挤到右侧）。
  // bcfg.header===false 则不出。
  if (showHeader && bcfg.header) {
    const h = bcfg.header
    def.header = (): Content => ({
      columns: [
        signWord(SIGNATURE.lead),
        ...brandRun('brandPlugin', h.plugin),
        signWord(SIGNATURE.mid, 8), // 左右各 +8pt → 两组之间留更大空隙
        ...brandRun('brandWebsite', h.website),
        { text: '', width: '*' },
      ],
      columnGap: 6, // 每列间统一间距（图标↔名、词↔组）；"from" 额外 ±8 边距把两组拉得更开
      margin: [margins[0], 14, margins[2], 0],
    })
  }
  // 深色主题：整页铺底色（pdfmake background 每页绘制）。
  if (pal.bg) {
    def.background = (_currentPage, size) => ({
      canvas: [{ type: 'rect', x: 0, y: 0, w: size.width, h: size.height, color: pal.bg }],
    })
  }
  return def
}
