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
  HeadingLevel,
  ImageRun,
  LevelFormat,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type ILevelsOptions,
  type IParagraphOptions,
} from 'docx'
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
  const cell = (text: string, header: boolean): TableCell => {
    // 表头加粗（链接在表头罕见，降级为纯文本）；正文单元格走完整内联富文本。
    const children = header
      ? parseInline(text).map((r) => new TextRun({ text: r.math ? latexToUnicode(r.text) : r.text, bold: true, italics: r.italic }))
      : inlineRuns(text)
    return new TableCell({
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
    width: { size: 100, type: WidthType.PERCENTAGE },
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
        return [new Paragraph(decorate({ children: [new TextRun({ text: `🖼 ${b.alt || '图片'}`, color: C_MUTED })], spacing: { after: 120 } }, ctx))]
      }
      return [new Paragraph(decorate({ children: [new ExternalHyperlink({ link: b.src, children: [new TextRun({ text: `🖼 ${b.alt || '图片'}`, color: C_LINK, underline: {} })] })], spacing: { after: 120 } }, ctx))]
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
      return [new Paragraph(decorate({ children: [new TextRun({ text: `🖼 ${b.alt || '矢量图形'}`, color: C_MUTED })], spacing: { after: 120 } }, ctx))]
    }
    case 'thinking':
      return [
        new Paragraph(decorate({ children: [new TextRun({ text: '思考过程', italics: true, color: C_MUTED })], spacing: { after: 40 } }, ctx)),
        ...blocksToParas(b.blocks, env, { ...ctx, indent: (ctx.indent ?? 0) + INDENT_STEP }, r),
      ]
    case 'html':
      return [new Paragraph(decorate({ children: [new TextRun({ text: stripTags(b.html) })], spacing: { after: 120 } }, ctx))]
  }
}

function renderQuote(b: QuoteBlock, env: ListEnv, ctx: Ctx, r?: Renderers): (Paragraph | Table)[] {
  return blocksToParas(b.blocks, env, { quote: true, indent: (ctx.indent ?? 0) + INDENT_STEP }, r)
}

function blocksToParas(blocks: ContentBlock[], env: ListEnv, ctx: Ctx, r?: Renderers): (Paragraph | Table)[] {
  return blocks.flatMap((b) => blockToParas(b, env, ctx, r))
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
}

function rule(after = 120, before = 80): Paragraph {
  return new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: C_RULE, space: 1 } }, spacing: { before, after } })
}

function messageToParas(m: Message, env: ListEnv, r?: Renderers): (Paragraph | Table)[] {
  return [
    new Paragraph({ children: [new TextRun({ text: roleLabel(m.role), bold: true, color: m.role === 'user' ? C_USER : C_ASSISTANT, size: 22 })], spacing: { before: 80, after: 80 } }),
    ...blocksToParas(m.content, env, {}, r),
    rule(),
  ]
}

export function buildDocx(conv: Conversation, opts: DocxOptions = {}): Document {
  const env: ListEnv = { numbering: [], counter: 0 }
  // 阿语内容 → 整篇 RTL（M12）。Word 原生整形阿语字形；这里只需让默认 run 走 RTL、段落右对齐，
  // 即得正确的连写 + 方向 + 对齐（纯阿语对话的常见情形）。混排段落的 bidi 基方向细节留待逐段精修。
  const rtl = conversationHasArabic(conv)
  const header: (Paragraph | Table)[] = [
    new Paragraph({ children: [new TextRun({ text: conv.title, bold: true, size: 36 })], spacing: { after: 40 } }),
    new Paragraph({ children: [new TextRun({ text: `${platformName(conv.platform)} · ${conv.url}`, color: C_MUTED, size: SZ_META })], spacing: { after: 20 } }),
    new Paragraph({ children: [new TextRun({ text: `导出时间 ${conv.capturedAt}${conv.model ? ` · 模型 ${conv.model}` : ''}`, color: C_MUTED, size: SZ_META })] }),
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

  const footer = new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({ text: opts.version ? `AI Chat Snapper v${opts.version} · ` : '', size: 16, color: C_MUTED }),
          new TextRun({ children: [PageNumber.CURRENT], size: 16, color: C_MUTED }),
          new TextRun({ text: ' / ', size: 16, color: C_MUTED }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: C_MUTED }),
        ],
      }),
    ],
  })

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
        properties: { page: { margin: { top: 720, bottom: 720, left: 900, right: 900 } } },
        footers: { default: footer },
        children: [...header, ...body],
      },
    ],
  })
}
