// ConversationModel → pdfmake docDefinition（纯函数，无 DOM，可 vitest 测）。
// pdfmake 在 offscreen 里据此渲染矢量 PDF（文字可选可搜）。
// S1：Latin/Roboto，文字/标题/列表/表格/引用/代码(mono 缺省用 Roboto)/分页/文档头。
// 代码高亮(S3)、CJK 字体(S2)、公式 SVG(S4)、图片内嵌后续切片接入。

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
import { parseInline } from '@/shared/inline'
import { highlightToRuns } from '@/shared/highlight'
import { latexToUnicode, degradeScripts } from '@/shared/latex-unicode'

/** LaTeX → SVG 渲染器（由 offscreen 注入 MathJax 实现；不传则公式降级为文本）。 */
export type MathRenderer = (latex: string, display: boolean) => { svg: string; width: number } | null

export interface PdfOptions {
  /** 页面大小，默认 A4。M10 接入更多自定义。 */
  pageSize?: 'A4' | 'LETTER'
  /** 默认字体名（pdfmake fonts 中已注册的）。含 CJK 时 offscreen 传 'NotoSansSC'，否则 'Roboto'。 */
  font?: string
  /** 公式渲染器。offscreen 注入 MathJax；省略则 math 块降级为 LaTeX 文本。 */
  renderMath?: MathRenderer
  /** 扩展版本号，打进页脚便于确认渲染所用代码版本（诊断用）。 */
  version?: string
}

// buildDocDefinition 同步执行，单线程；用模块级变量在块构建期传递 renderMath / 当前字体，避免逐层穿参。
let currentMath: MathRenderer | undefined
// 当前 PDF 字体名 → latexToUnicode 据此按字体真实字形覆盖过滤上下标（缺字形降级 ^x/_x，免方框）。
let currentFont: string | undefined

const LINK_COLOR = '#2563eb'
const CODE_COLOR = '#b91c1c'
const MUTED = '#6b7280'
const RULE = '#e5e7eb'
const CONTENT_WIDTH = 515 // A4 - 默认页边距

/** 内联 Markdown → pdfmake 文本 run 数组。 */
function inline(text: string): Content[] {
  return parseInline(text).map((r): Content => {
    if (r.link) return { text: degradeScripts(r.text, currentFont), link: r.link, color: LINK_COLOR, decoration: 'underline' }
    // 行内公式：pdfmake 无法在文本流中嵌 SVG → LaTeX 转 Unicode 近似（ℏ/Ψ/Ĥ/²…）+ 斜体（保留粗体）。
    if (r.math) return { text: latexToUnicode(r.text, currentFont), italics: true, bold: r.bold }
    return {
      // 对话原文里字面书写的 Unicode 上下标（如 ChatGPT 写的 m₁/H₂O）按字体降级，免缺字形方框。
      text: degradeScripts(r.text, currentFont),
      bold: r.bold,
      italics: r.italic,
      // S1 无等宽字体：行内码用颜色区分。S2/S3 接入 mono/高亮。
      color: r.code ? CODE_COLOR : undefined,
    }
  })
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
  if (b.language) stack.push({ text: b.language, color: MUTED, fontSize: 8, margin: [0, 0, 0, 2] })
  // 语法高亮 → 着色 run（S3）。未知语言降级为无色单 run。
  const runs: Content[] = highlightToRuns(b.code, b.language).map((r) => ({
    text: r.text,
    color: r.color ?? '#24292e',
    preserveLeadingSpaces: true,
  }))
  stack.push({ text: runs, fontSize: 9, lineHeight: 1.2 })
  return {
    table: { widths: ['*'], body: [[{ stack, margin: [6, 6, 6, 6] }]] },
    layout: {
      fillColor: () => '#f3f4f6',
      hLineWidth: () => 0,
      vLineWidth: () => 0,
    },
    margin: [0, 4, 0, 8],
  }
}

function quoteToContent(b: QuoteBlock): Content {
  return {
    table: { widths: ['*'], body: [[{ stack: blocksToContent(b.blocks), margin: [8, 2, 0, 2], color: MUTED }]] },
    layout: {
      // 仅左边竖线，模拟引用条
      hLineWidth: () => 0,
      vLineWidth: (i: number) => (i === 0 ? 2 : 0),
      vLineColor: () => '#d1d5db',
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
      // S1：占位链接（真实内嵌需 offscreen 取字节，后续切片）。
      return { text: `🖼 ${b.alt || '图片'}`, link: b.src, color: LINK_COLOR, style: 'paragraph' }
    case 'math': {
      // S4：MathJax→SVG 矢量；无渲染器时降级为 LaTeX 文本。
      const r = currentMath?.(b.latex, true)
      if (r) return { svg: r.svg, width: r.width, margin: [0, 6, 0, 8] }
      return { text: latexToUnicode(b.latex, currentFont), italics: true, color: MUTED, style: 'paragraph' }
    }
    case 'thinking':
      return {
        stack: [{ text: '思考过程', color: MUTED, italics: true, margin: [0, 0, 0, 2] }, ...blocksToContent(b.blocks)],
        margin: [0, 2, 0, 6],
      }
    case 'html':
      return { text: stripTags(b.html), style: 'paragraph' }
  }
}

function blocksToContent(blocks: ContentBlock[]): Content[] {
  return blocks.map(blockToContent)
}

function messageToContent(m: Message): Content[] {
  return [
    { text: roleLabel(m.role), style: m.role === 'user' ? 'roleUser' : 'roleAssistant' },
    ...blocksToContent(m.content),
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_WIDTH, y2: 0, lineColor: RULE }], margin: [0, 8, 0, 10] },
  ]
}

const STYLES: StyleDictionary = {
  title: { fontSize: 18, bold: true, margin: [0, 0, 0, 4] },
  meta: { fontSize: 9, color: MUTED },
  roleUser: { fontSize: 11, bold: true, color: '#047857', margin: [0, 4, 0, 4] },
  roleAssistant: { fontSize: 11, bold: true, color: '#1d4ed8', margin: [0, 4, 0, 4] },
  paragraph: { fontSize: 10, margin: [0, 0, 0, 6], lineHeight: 1.35 },
  h1: { fontSize: 16, bold: true, margin: [0, 6, 0, 4] },
  h2: { fontSize: 14, bold: true, margin: [0, 6, 0, 4] },
  h3: { fontSize: 12, bold: true, margin: [0, 4, 0, 3] },
  h4: { fontSize: 11, bold: true, margin: [0, 4, 0, 3] },
  h5: { fontSize: 10, bold: true, margin: [0, 4, 0, 2] },
  h6: { fontSize: 10, bold: true, color: MUTED, margin: [0, 4, 0, 2] },
}

export function buildDocDefinition(conv: Conversation, opts: PdfOptions = {}): TDocumentDefinitions {
  currentMath = opts.renderMath
  currentFont = opts.font
  const header: Content[] = [
    { text: conv.title, style: 'title' },
    { text: `${platformName(conv.platform)} · ${conv.url}`, style: 'meta' },
    { text: `导出时间 ${conv.capturedAt}${conv.model ? ` · 模型 ${conv.model}` : ''}`, style: 'meta' },
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_WIDTH, y2: 0, lineColor: RULE }], margin: [0, 8, 0, 12] },
  ]
  const body: Content[] = conv.messages.flatMap(messageToContent)

  return {
    pageSize: opts.pageSize ?? 'A4',
    pageMargins: [40, 40, 40, 50],
    info: { title: conv.title, creator: 'AI Chat Snapper' },
    content: [...header, ...body],
    styles: STYLES,
    defaultStyle: { font: opts.font ?? 'Roboto', fontSize: 10, lineHeight: 1.3 },
    footer: (currentPage: number, pageCount: number): Content => ({
      text: `${opts.version ? `AI Chat Snapper v${opts.version} · ` : ''}${currentPage} / ${pageCount}`,
      alignment: 'center',
      fontSize: 8,
      color: MUTED,
      margin: [0, 8, 0, 0],
    }),
  }
}
