// ConversationModel → docx Document（纯函数，无 DOM / 无 canvas，可 vitest 测）。
// offscreen 里 Packer.toBlob(doc) 落盘为 .docx（M6 高保真 Word 导出）。
// 复用共享层：parseInline（内联富文本）/ highlightToRuns（代码着色）/ latexToUnicode（行内公式）。
//
// 关键差异 vs PDF（doc-definition.ts）：
//  • CJK 不需要内嵌/下载字体——docx 只记字体名，由 Word 本机字体回退渲染中文（pdfmake 无回退才要内嵌）。
//    故 docx 用全量 latexToUnicode（不传 font）、不做 degradeScripts（那是 pdfmake 缺字形专属的坑）。
//  • 块级公式：MathJax→SVG→PNG 内嵌为图片（opts.renderMath 由 offscreen 注入；缺则降级为 Unicode 文本）。
//  • 行内公式：转 Unicode 近似文本（Word 字体回退足够可读，按拍板决策不做行内图片）。

import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TabStopType,
  TextRun,
  WidthType,
  type ILevelsOptions,
  type IParagraphOptions,
} from 'docx'
import { DEFAULT_BRANDING, SIGNATURE, type BrandingConfig, type BrandLink } from '@/shared/branding'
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
import { parseInline } from '@/shared/inline'
import { highlightToRuns, type ColorRun } from '@/shared/highlight'
import { latexToUnicode } from '@/shared/latex-unicode'
import { conversationHasArabic } from '@/shared/cjk'

/** 块级公式 PNG（由 offscreen 的 SVG→canvas 光栅化产出；width/height 为显示像素）。 */
export interface MathPng {
  data: Uint8Array
  width: number
  height: number
}
/** LaTeX → PNG 同步查表（offscreen 预渲染好所有块公式后注入；返回 null 则降级为文本）。 */
export type MathPngRenderer = (latex: string) => MathPng | null

/** 内嵌图片（由 offscreen 把 data URL 预解析产出；width/height 为显示像素，type 为 docx 支持的类型）。 */
export interface DocxImage {
  data: Uint8Array
  width: number
  height: number
  type: 'png' | 'jpg' | 'gif' | 'bmp'
}
/** data URL → DocxImage 同步查表（offscreen 预解析所有图片后注入；返回 null 则降级为文本占位）。 */
export type ImageRenderer = (src: string) => DocxImage | null
/** 内联 SVG → PNG 同步查表（docx 无矢量，offscreen 把 SVG 光栅化为 PNG 后注入；返回 null 则降级为文本占位）。 */
export type SvgRenderer = (svg: string) => MathPng | null

export interface DocxOptions {
  /** 块公式渲染器。offscreen 注入；省略则块公式降级为 Unicode 文本。 */
  renderMath?: MathPngRenderer
  /** 图片渲染器（data URL → 字节+尺寸）。offscreen 注入；省略则 data URL 图降级为文本占位。 */
  renderImage?: ImageRenderer
  /** 内联 SVG 渲染器（SVG → 光栅 PNG）。offscreen 注入；省略则 SVG 降级为文本占位。 */
  renderSvg?: SvgRenderer
  /** 扩展版本号，写进页脚（诊断用）。 */
  version?: string
  /** 品牌页眉/页脚（M-branding）。logo 为 offscreen 预解析的 DocxImage；缺则降级为纯文字链接。 */
  brand?: DocxBrand
  /** 导出内容语言（角色名/来源/页脚等标签本地化）。默认 'en'。 */
  locale?: LocaleCode
}

// 当前导出语言的标签集 + locale（在 buildDocx 入口设置；buildDocx 同步单线程，helper 经模块级读取，
// 避免逐层穿参——同 doc-definition.ts 的做法）。
let L: ExportLabels = exportLabels('en')
let curLocale: LocaleCode = 'en'

/** 品牌 logo（DocxImage，offscreen 注入）+ 配置（缺省 DEFAULT_BRANDING；付费版可传自定义）。 */
export interface DocxBrand {
  website?: DocxImage
  plugin?: DocxImage
  config?: BrandingConfig
}

/** 渲染器集合：贯穿块分发，把块公式 PNG / 图片字节 / SVG 光栅按需查表（offscreen 注入；纯函数侧只查不算）。 */
interface Renderers {
  math?: MathPngRenderer
  image?: ImageRenderer
  svg?: SvgRenderer
}

// 颜色（docx 用无 # 的 6 位 hex）。与 PDF 配色对齐。
const C_LINK = '2563EB'
const C_CODE = 'B91C1C'
const C_MUTED = '6B7280'
const C_RULE = 'E5E7EB'
const C_CODE_BG = 'F3F4F6'
const C_CODE_FG = '24292E'
const C_USER = '047857'
const C_ASSISTANT = '1D4ED8'

const FONT_BODY = 'Calibri'
const FONT_MONO = 'Consolas'

// 尺寸：docx run.size 为半磅（10pt→20）；indent/spacing 为 twip（1pt=20twip，1 缩进级≈360twip）。
const SZ_BODY = 20
const SZ_CODE = 18
const SZ_META = 18
const SZ_CODE_LABEL = 16
const INDENT_STEP = 360

type ParaChild = TextRun | ExternalHyperlink | ImageRun

/** 渲染上下文：在引用块内时给段落加左边框 + 缩进 + 灰字。 */
interface Ctx {
  quote?: boolean
  /** 额外左缩进（twip），用于引用嵌套。 */
  indent?: number
}

// ── 内联 ────────────────────────────────────────────────────────
/** 内联 Markdown → docx run（**粗** / _斜_ / `码` / [链接] / $公式$）。 */
function inlineRuns(text: string): ParaChild[] {
  return parseInline(text).map((r): ParaChild => {
    if (r.link) {
      return new ExternalHyperlink({
        link: r.link,
        children: [new TextRun({ text: r.text, color: C_LINK, underline: {}, bold: r.bold, italics: r.italic })],
      })
    }
    // 行内公式：转 Unicode 近似（Word 有字体回退，不像 pdfmake 要按字形过滤）。
    if (r.math) return new TextRun({ text: latexToUnicode(r.text), italics: true, bold: r.bold })
    if (r.code) {
      return new TextRun({ text: r.text, font: FONT_MONO, color: C_CODE, shading: { type: ShadingType.CLEAR, fill: C_CODE_BG } })
    }
    return new TextRun({ text: r.text, bold: r.bold, italics: r.italic })
  })
}

function decorate(opts: IParagraphOptions, ctx: Ctx): IParagraphOptions {
  const left = ctx.indent ?? 0
  if (!ctx.quote && !left) return opts
  return {
    ...opts,
    indent: { left, ...(opts.indent ?? {}) },
    ...(ctx.quote
      ? {
          border: { left: { style: BorderStyle.SINGLE, size: 12, color: 'D1D5DB', space: 8 } },
        }
      : {}),
  }
}

// ── 列表（编号实例随用随建，保证每个有序列表从 1 重新计数）──────────────
interface ListEnv {
  /** 累积的有序列表编号配置（最终挂到 Document.numbering.config）。 */
  numbering: { reference: string; levels: ILevelsOptions[] }[]
  counter: number
}

function renderList(list: ListBlock, depth: number, env: ListEnv, ctx: Ctx): Paragraph[] {
  const out: Paragraph[] = []
  let ref: string | undefined
  if (list.ordered) {
    ref = `ol-${env.counter++}`
    env.numbering.push({
      reference: ref,
      levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START }],
    })
  }
  for (const it of list.items) {
    const base: IParagraphOptions = {
      children: inlineRuns(it.text),
      spacing: { after: 40 },
      ...(list.ordered
        ? { numbering: { reference: ref!, level: 0 }, indent: { left: (ctx.indent ?? 0) + INDENT_STEP * (depth + 1), hanging: INDENT_STEP } }
        : { bullet: { level: depth } }),
    }
    out.push(new Paragraph(ctx.quote ? decorate(base, ctx) : base))
    if (it.sublist) out.push(...renderList(it.sublist, depth + 1, env, ctx))
  }
  return out
}

// ── 代码块 ──────────────────────────────────────────────────────
/** 把着色 run 按 \n 切成行（保留空行，使灰底逐行连续）。 */
export function runsToLines(runs: ColorRun[]): ColorRun[][] {
  const lines: ColorRun[][] = [[]]
  for (const r of runs) {
    const parts = r.text.split('\n')
    parts.forEach((p, i) => {
      if (i > 0) lines.push([])
      if (p) lines[lines.length - 1].push({ text: p, color: r.color })
    })
  }
  // 末尾若因结尾换行多出一空行，去掉（避免代码块尾部多一行灰条）。
  if (lines.length > 1 && lines[lines.length - 1].length === 0) lines.pop()
  return lines
}

function renderCode(b: CodeBlock, ctx: Ctx): Paragraph[] {
  const out: Paragraph[] = []
  const shading = { type: ShadingType.CLEAR, fill: C_CODE_BG }
  if (b.language) {
    out.push(
      new Paragraph(
        decorate({ children: [new TextRun({ text: b.language, color: C_MUTED, size: SZ_CODE_LABEL })], shading, spacing: { after: 0 } }, ctx),
      ),
    )
  }
  for (const line of runsToLines(highlightToRuns(b.code, b.language))) {
    const children = line.length
      ? line.map((r) => new TextRun({ text: r.text, font: FONT_MONO, size: SZ_CODE, color: r.color ? r.color.replace('#', '') : C_CODE_FG }))
      : [new TextRun({ text: '', font: FONT_MONO, size: SZ_CODE })]
    out.push(new Paragraph(decorate({ children, shading, spacing: { after: 0, line: 264, lineRule: 'auto' } }, ctx)))
  }
  return out
}

// ── 表格 ────────────────────────────────────────────────────────
function renderTable(t: TableBlock): Table {
  const cols = Math.max(t.headers.length, ...t.rows.map((r) => r.length), 1)
  const pad = (a: string[]): string[] => {
    const c = a.slice()
    while (c.length < cols) c.push('')
    return c
  }
  const border = { style: BorderStyle.SINGLE, size: 2, color: C_RULE }
  // ❌ 曾用百分比表宽/无 cell 宽：Word/PDF 正常，但 Google Docs 的 docx→GoogleDoc 转换不认百分比 → 把每列
  //    压成「1 字/行」的细条（见 docs/pitfalls/03）。✅ 给【绝对列宽（twip）】+ tblGrid，三端都正常。
  const colW = Math.floor(A4_CONTENT_TWIP / cols)
  const cell = (text: string, header: boolean): TableCell => {
    // 表头加粗（链接在表头罕见，降级为纯文本）；正文单元格走完整内联富文本。
    const children = header
      ? parseInline(text).map((r) => new TextRun({ text: r.math ? latexToUnicode(r.text) : r.text, bold: true, italics: r.italic }))
      : inlineRuns(text)
    return new TableCell({
      width: { size: colW, type: WidthType.DXA },
      children: [new Paragraph({ children, spacing: { after: 0 } })],
      shading: header ? { type: ShadingType.CLEAR, fill: C_CODE_BG } : undefined,
      margins: { top: 40, bottom: 40, left: 80, right: 80 },
    })
  }
  const rows: TableRow[] = []
  if (t.headers.length) {
    rows.push(new TableRow({ tableHeader: true, children: pad(t.headers).map((h) => cell(h, true)) }))
  }
  t.rows.forEach((r) => rows.push(new TableRow({ children: pad(r).map((c) => cell(c, false)) })))
  if (rows.length === 0) rows.push(new TableRow({ children: [cell('', false)] }))
  return new Table({
    columnWidths: Array<number>(cols).fill(colW),
    width: { size: colW * cols, type: WidthType.DXA },
    borders: { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border },
    rows,
  })
}

// ── 块分发 ──────────────────────────────────────────────────────
function blockToParas(b: ContentBlock, env: ListEnv, ctx: Ctx, r?: Renderers): (Paragraph | Table)[] {
  switch (b.type) {
    case 'paragraph':
      return [new Paragraph(decorate({ children: inlineRuns(b.text), spacing: { after: 120 } }, ctx))]
    case 'heading': {
      const level = ([HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6] as const)[b.level - 1]
      const size = [32, 28, 24, 22, 20, 20][b.level - 1]
      return [new Paragraph(decorate({ heading: level, children: parseInline(b.text).map((r) => new TextRun({ text: r.math ? latexToUnicode(r.text) : r.text, bold: true, size, italics: r.italic })), spacing: { before: 120, after: 60 } }, ctx))]
    }
    case 'code':
      return renderCode(b, ctx)
    case 'list':
      return renderList(b, 0, env, ctx)
    case 'quote':
      return renderQuote(b, env, ctx, r)
    case 'table':
      return [renderTable(b), new Paragraph({ text: '', spacing: { after: 80 } })]
    case 'image': {
      // data URL（SW 内联的图片字节）→ 经 offscreen 注入的 renderImage 解析为字节+尺寸后真正内嵌；
      //   解析失败（不支持类型/未注入渲染器）→ 文本占位（绝不把巨长 data: 串塞 ExternalHyperlink，会撑爆 docx）。
      // http 链接 → 可点超链接占位（图片未内联，多为临时签名 URL）。
      if (b.src.startsWith('data:')) {
        const img = r?.image?.(b.src)
        if (img) {
          const caption = b.alt?.trim()
          return [
            new Paragraph(decorate({ children: [new ImageRun({ type: img.type, data: img.data, transformation: { width: img.width, height: img.height } })], alignment: AlignmentType.CENTER, spacing: { before: 80, after: caption ? 20 : 120 } }, ctx)),
            ...(caption ? [new Paragraph(decorate({ children: [new TextRun({ text: caption, italics: true, color: C_MUTED, size: SZ_META })], alignment: AlignmentType.CENTER, spacing: { after: 120 } }, ctx))] : []),
          ]
        }
        return [new Paragraph(decorate({ children: [new TextRun({ text: `🖼 ${b.alt || L.image}`, color: C_MUTED })], spacing: { after: 120 } }, ctx))]
      }
      return [new Paragraph(decorate({ children: [new ExternalHyperlink({ link: b.src, children: [new TextRun({ text: `🖼 ${b.alt || L.image}`, color: C_LINK, underline: {} })] })], spacing: { after: 120 } }, ctx))]
    }
    case 'math': {
      const png = r?.math?.(b.latex)
      if (png) {
        return [new Paragraph(decorate({ children: [new ImageRun({ type: 'png', data: png.data, transformation: { width: png.width, height: png.height } })], alignment: AlignmentType.CENTER, spacing: { before: 80, after: 120 } }, ctx))]
      }
      return [new Paragraph(decorate({ children: [new TextRun({ text: latexToUnicode(b.latex), italics: true, color: C_MUTED })], spacing: { after: 120 } }, ctx))]
    }
    case 'svg': {
      // docx 无矢量 → offscreen 注入的 renderSvg 把 SVG 光栅化为 PNG 内嵌；失败/未注入 → 文本占位。
      const png = r?.svg?.(b.svg)
      if (png) {
        const caption = b.alt?.trim()
        return [
          new Paragraph(decorate({ children: [new ImageRun({ type: 'png', data: png.data, transformation: { width: png.width, height: png.height } })], alignment: AlignmentType.CENTER, spacing: { before: 80, after: caption ? 20 : 120 } }, ctx)),
          ...(caption ? [new Paragraph(decorate({ children: [new TextRun({ text: caption, italics: true, color: C_MUTED, size: SZ_META })], alignment: AlignmentType.CENTER, spacing: { after: 120 } }, ctx))] : []),
        ]
      }
      return [new Paragraph(decorate({ children: [new TextRun({ text: `🖼 ${b.alt || L.vectorImage}`, color: C_MUTED })], spacing: { after: 120 } }, ctx))]
    }
    case 'thinking':
      return [
        new Paragraph(decorate({ children: [new TextRun({ text: L.thinking, italics: true, color: C_MUTED })], spacing: { after: 40 } }, ctx)),
        ...blocksToParas(b.blocks, env, { ...ctx, indent: (ctx.indent ?? 0) + INDENT_STEP }, r),
      ]
    case 'html':
      return [new Paragraph(decorate({ children: [new TextRun({ text: stripTags(b.html) })], spacing: { after: 120 } }, ctx))]
  }
}

function renderQuote(b: QuoteBlock, env: ListEnv, ctx: Ctx, r?: Renderers): (Paragraph | Table)[] {
  return blocksToParas(b.blocks, env, { quote: true, indent: (ctx.indent ?? 0) + INDENT_STEP }, r)
}

// 多张连续可嵌入图（页面里的画廊/网格）→ 单段落内【内联多图 + 每 N 张强制换行】按行排版。
// ❌ 曾用无边框表格：Word 正常，但 Google Docs 的 docx→GoogleDoc 转换会【丢掉表格内图片】+ 把百分比列宽
//    压成「1 字/行」（见 docs/pitfalls/03）。✅ 改为内联 ImageRun——Google Docs 对内联图转换最可靠。
const DOCX_CONTENT_PX = 674 // A4 内容区宽 ≈ (11906 − 900×2) twip ÷ 15 ≈ 674px @96dpi

function galleryToParas(imgs: DocxImage[]): Paragraph {
  const n = imgs.length
  const perRow = n <= 3 ? n : n === 4 ? 2 : 3 // 1–3 张一行；4 张 2×2；≥5 张每行 3（5→3+2），同 PDF
  const targetW = Math.floor(DOCX_CONTENT_PX / perRow) - 12 // 每图目标宽，留图间距
  const children: ParaChild[] = []
  imgs.forEach((img, idx) => {
    const scale = Math.min(1, targetW / img.width) // 只缩不放大
    const w = Math.max(1, Math.round(img.width * scale))
    const h = Math.max(1, Math.round(img.height * scale))
    children.push(new ImageRun({ type: img.type, data: img.data, transformation: { width: w, height: h } }))
    // 每行满 perRow 张 → 强制换行（保证整齐成行）；行内图之间塞空格拉开间距。
    if (idx < n - 1) children.push(new TextRun((idx + 1) % perRow === 0 ? { break: 1 } : { text: '   ' }))
  })
  return new Paragraph({ children, alignment: AlignmentType.CENTER, spacing: { before: 80, after: 120 } })
}

function blocksToParas(blocks: ContentBlock[], env: ListEnv, ctx: Ctx, r?: Renderers): (Paragraph | Table)[] {
  const out: (Paragraph | Table)[] = []
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i]
    // 连续可嵌入图（data URL 且 renderImage 能解析）≥2 张 → 画廊行表格；否则照常逐块渲染。
    if (b.type === 'image' && b.src.startsWith('data:') && r?.image) {
      const imgs: DocxImage[] = []
      let j = i
      while (j < blocks.length) {
        const bj = blocks[j]
        if (bj.type !== 'image' || !bj.src.startsWith('data:')) break
        const im = r.image(bj.src)
        if (!im) break
        imgs.push(im)
        j++
      }
      if (imgs.length >= 2) {
        out.push(galleryToParas(imgs))
        i = j - 1
        continue
      }
    }
    out.push(...blockToParas(b, env, ctx, r))
  }
  return out
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
}

function rule(after = 120, before = 80): Paragraph {
  return new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: C_RULE, space: 1 } }, spacing: { before, after } })
}

function messageToParas(m: Message, env: ListEnv, r?: Renderers): (Paragraph | Table)[] {
  return [
    new Paragraph({ children: [new TextRun({ text: roleLabel(m.role, curLocale), bold: true, color: m.role === 'user' ? C_USER : C_ASSISTANT, size: 22 })], spacing: { before: 80, after: 80 } }),
    ...blocksToParas(m.content, env, {}, r),
    rule(),
  ]
}

// ── 品牌页眉/页脚 ──────────────────────────────────────────────
// A4 宽 11906twip − 左右页边距各 900 = 内容宽，页脚 TabStops（居中/右对齐）用。
// 与 section 显式设的 A4 size 一致（见 buildDocx），保证 tab 落点准确。
const A4_CONTENT_TWIP = 11906 - 900 - 900

/** 页眉里一组「logo + 名（超链接）」。logo 缺失则只出超链接文字。 */
function brandHeaderRuns(logo: DocxImage | undefined, link: BrandLink): ParaChild[] {
  const runs: ParaChild[] = []
  if (logo) runs.push(new ImageRun({ type: logo.type, data: logo.data, transformation: { width: logo.width, height: logo.height } }))
  runs.push(
    new ExternalHyperlink({
      link: link.url,
      children: [new TextRun({ text: ` ${link.name}`, color: C_LINK, underline: {}, size: SZ_META })],
    }),
  )
  return runs
}

/** 品牌页眉：整句「Generated by {插件} from {网站}」居中，底部细线。cfg.header===false 则不出页眉。 */
function buildBrandHeader(brand: DocxBrand | undefined, cfg: BrandingConfig): Header | undefined {
  if (cfg.header === false) return undefined
  const h = cfg.header
  const word = (text: string): TextRun => new TextRun({ text, size: SZ_META, color: C_MUTED })
  return new Header({
    children: [
      new Paragraph({
        alignment: AlignmentType.LEFT,
        children: [
          word(`${SIGNATURE.lead} `),
          ...brandHeaderRuns(brand?.plugin, h.plugin),
          word(`      ${SIGNATURE.mid}  `), // 两组之间留更大空隙
          ...brandHeaderRuns(brand?.website, h.website),
        ],
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: C_RULE, space: 1 } },
        spacing: { after: 80 },
      }),
    ],
  })
}

/** 品牌页脚：TabStops 三段——左=模型 · 中=页号(+淡色版本号诊断) · 右=「原始链接」超链接。 */
function buildBrandFooter(conv: Conversation, version: string | undefined, cfg: BrandingConfig): Footer {
  const f = cfg.footer
  const children: ParaChild[] = []
  if (f.showModel && conv.model) children.push(new TextRun({ text: `${L.model} ${conv.model}`, size: 16, color: C_MUTED }))
  children.push(new TextRun({ text: '\t', size: 16 }))
  if (f.showPageNumber) {
    children.push(new TextRun({ children: [PageNumber.CURRENT], size: 16, color: C_MUTED }))
    children.push(new TextRun({ text: ' / ', size: 16, color: C_MUTED }))
    children.push(new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: C_MUTED }))
    if (version) children.push(new TextRun({ text: `  v${version}`, size: 14, color: C_RULE }))
  }
  children.push(new TextRun({ text: '\t', size: 16 }))
  if (f.showSourceLink && conv.url) {
    children.push(
      new ExternalHyperlink({ link: conv.url, children: [new TextRun({ text: L.originalLink, color: C_LINK, underline: {}, size: 16 })] }),
    )
  }
  return new Footer({
    children: [
      new Paragraph({
        children,
        tabStops: [
          { type: TabStopType.CENTER, position: Math.round(A4_CONTENT_TWIP / 2) },
          { type: TabStopType.RIGHT, position: A4_CONTENT_TWIP },
        ],
      }),
    ],
  })
}

export function buildDocx(conv: Conversation, opts: DocxOptions = {}): Document {
  curLocale = opts.locale ?? 'en'
  L = exportLabels(curLocale)
  const env: ListEnv = { numbering: [], counter: 0 }
  // 阿语内容 → 整篇 RTL（M12）。Word 原生整形阿语字形；这里只需让默认 run 走 RTL、段落右对齐，
  // 即得正确的连写 + 方向 + 对齐（纯阿语对话的常见情形）。混排段落的 bidi 基方向细节留待逐段精修。
  const rtl = conversationHasArabic(conv)
  const header: (Paragraph | Table)[] = [
    new Paragraph({ children: [new TextRun({ text: conv.title, bold: true, size: 36 })], spacing: { after: 40 } }),
    new Paragraph({ children: [new TextRun({ text: `${platformName(conv.platform, curLocale)} · ${conv.url}`, color: C_MUTED, size: SZ_META })], spacing: { after: 20 } }),
    new Paragraph({ children: [new TextRun({ text: `${L.exportTime} ${conv.capturedAt}${conv.model ? ` · ${L.model} ${conv.model}` : ''}`, color: C_MUTED, size: SZ_META })] }),
    rule(160, 80),
  ]
  if (conv.preface?.trim()) {
    conv.preface
      .trim()
      .split(/\n{2,}/)
      .forEach((p) => header.push(new Paragraph({ children: [new TextRun({ text: p.trim(), italics: true, color: C_MUTED })], spacing: { after: 120 } })))
    header.push(rule(120, 40))
  }
  const renderers: Renderers = { math: opts.renderMath, image: opts.renderImage, svg: opts.renderSvg }
  const body = conv.messages.flatMap((m) => messageToParas(m, env, renderers))

  const bcfg = opts.brand?.config ?? DEFAULT_BRANDING
  const footer = buildBrandFooter(conv, opts.version, bcfg)
  const brandHeader = buildBrandHeader(opts.brand, bcfg)

  return new Document({
    creator: 'AI Chat Snapper',
    title: conv.title,
    numbering: { config: env.numbering },
    styles: {
      default: {
        document: {
          run: { font: FONT_BODY, size: SZ_BODY, ...(rtl ? { rightToLeft: true } : {}) },
          ...(rtl ? { paragraph: { alignment: AlignmentType.RIGHT } } : {}),
        },
      },
    },
    sections: [
      {
        properties: {
          // 显式 A4（与 A4_CONTENT_TWIP 一致，保证页脚 TabStops 落点准）。
          // 有品牌页眉 → 抬高 top 边距并设 header 落点，避免页眉压正文。
          page: {
            size: { width: 11906, height: 16838 },
            margin: brandHeader
              ? { top: 1134, bottom: 720, left: 900, right: 900, header: 567, footer: 360 }
              : { top: 720, bottom: 720, left: 900, right: 900 },
          },
        },
        ...(brandHeader ? { headers: { default: brandHeader } } : {}),
        footers: { default: footer },
        children: [...header, ...body],
      },
    ],
  })
}
