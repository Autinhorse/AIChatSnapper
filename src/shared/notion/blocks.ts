// ConversationModel → Notion 原生块 JSON（M14）。纯函数、无网络，可 vitest 测。
// 覆盖 paragraph/heading/code/list(嵌套)/table/quote/equation + thinking(toggle)/image(链接)/html。
// 内联走 parseInline → Notion rich_text（注解 bold/italic/code/link + inline equation）。
// Notion 限制：单 rich_text content ≤2000 字（超长切片）；append 单次 ≤100 顶层块（批处理在 client 做）。

import type { ContentBlock, Conversation, ListBlock, Message } from '@/shared/conversation'
import { roleLabel } from '@/shared/serializers/common'
import { exportLabels } from '@/shared/export-i18n'
import type { LocaleCode } from '@/shared/i18n'
import { parseInline } from '@/shared/inline'

export interface RichText {
  type: 'text' | 'equation'
  text?: { content: string; link: { url: string } | null }
  equation?: { expression: string }
  annotations?: { bold?: boolean; italic?: boolean; code?: boolean; strikethrough?: boolean }
}
export interface NotionBlock {
  object: 'block'
  type: string
  [key: string]: unknown
}

const RT_LIMIT = 2000 // Notion 单个 text content 上限

function chunk(s: string, n = RT_LIMIT): string[] {
  if (s.length <= n) return [s]
  const out: string[] = []
  for (let i = 0; i < s.length; i += n) out.push(s.slice(i, i + n))
  return out
}

/** 内联 Markdown → Notion rich_text[]（注解 + 链接 + inline equation；超长切片）。 */
export function richText(text: string): RichText[] {
  const runs = parseInline(text)
  const out: RichText[] = []
  for (const r of runs) {
    if (r.math) {
      out.push({ type: 'equation', equation: { expression: r.text } })
      continue
    }
    const annotations: RichText['annotations'] = {}
    if (r.bold) annotations.bold = true
    if (r.italic) annotations.italic = true
    if (r.code) annotations.code = true
    for (const c of chunk(r.text)) {
      out.push({ type: 'text', text: { content: c, link: r.link ? { url: r.link } : null }, annotations })
    }
  }
  return out.length ? out : [{ type: 'text', text: { content: '', link: null } }]
}

function plainText(text: string): RichText[] {
  return chunk(text).map((c) => ({ type: 'text', text: { content: c, link: null } }))
}

// ── 代码语言：highlight.js 名 → Notion code 块支持的枚举（不在集合内 → plain text）──
const NOTION_LANGS = new Set([
  'abap', 'arduino', 'bash', 'basic', 'c', 'clojure', 'coffeescript', 'c++', 'c#', 'css', 'dart', 'diff', 'docker',
  'elixir', 'elm', 'erlang', 'flow', 'fortran', 'f#', 'gherkin', 'glsl', 'go', 'graphql', 'groovy', 'haskell', 'html',
  'java', 'javascript', 'json', 'julia', 'kotlin', 'latex', 'less', 'lisp', 'livescript', 'lua', 'makefile', 'markdown',
  'matlab', 'mermaid', 'nix', 'objective-c', 'ocaml', 'pascal', 'perl', 'php', 'plain text', 'powershell', 'prolog',
  'protobuf', 'python', 'r', 'ruby', 'rust', 'sass', 'scala', 'scheme', 'scss', 'shell', 'sql', 'swift', 'typescript',
  'vb.net', 'verilog', 'vhdl', 'visual basic', 'webassembly', 'xml', 'yaml',
])
const LANG_ALIAS: Record<string, string> = {
  js: 'javascript', ts: 'typescript', py: 'python', rb: 'ruby', sh: 'shell', 'c++': 'c++', cpp: 'c++', cs: 'c#',
  'objective-c': 'objective-c', objc: 'objective-c', yml: 'yaml', md: 'markdown', tex: 'latex', ps1: 'powershell', golang: 'go',
}
function notionLang(language: string | null): string {
  if (!language) return 'plain text'
  const l = language.toLowerCase()
  const mapped = LANG_ALIAS[l] ?? l
  return NOTION_LANGS.has(mapped) ? mapped : 'plain text'
}

function isHttp(url: string): boolean {
  return /^https?:\/\//i.test(url)
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
}

function listItems(list: ListBlock): NotionBlock[] {
  const type = list.ordered ? 'numbered_list_item' : 'bulleted_list_item'
  return list.items.map((it) => {
    const payload: Record<string, unknown> = { rich_text: richText(it.text) }
    if (it.sublist) payload.children = listItems(it.sublist)
    return { object: 'block', type, [type]: payload } as NotionBlock
  })
}

/** 单个内容块 → Notion 块（数组：list/部分块映射成多块）。locale 本地化思考过程/矢量图形/图片占位。 */
export function blockToNotion(b: ContentBlock, locale: LocaleCode = 'en'): NotionBlock[] {
  switch (b.type) {
    case 'paragraph':
      return [{ object: 'block', type: 'paragraph', paragraph: { rich_text: richText(b.text) } }]
    case 'heading': {
      const h = b.level <= 1 ? 'heading_1' : b.level === 2 ? 'heading_2' : 'heading_3'
      return [{ object: 'block', type: h, [h]: { rich_text: richText(b.text) } }]
    }
    case 'code':
      return [
        {
          object: 'block',
          type: 'code',
          code: { rich_text: plainText(b.code), language: notionLang(b.language) },
        },
      ]
    case 'list':
      return listItems(b)
    case 'quote':
      return [{ object: 'block', type: 'quote', quote: { rich_text: [], children: b.blocks.flatMap((x) => blockToNotion(x, locale)) } }]
    case 'table': {
      const cols = Math.max(b.headers.length, ...b.rows.map((r) => r.length), 1)
      const pad = (a: string[]): string[] => {
        const c = a.slice()
        while (c.length < cols) c.push('')
        return c
      }
      const row = (cells: string[]): NotionBlock => ({
        object: 'block',
        type: 'table_row',
        table_row: { cells: pad(cells).map((c) => richText(c)) },
      })
      const children: NotionBlock[] = []
      if (b.headers.length) children.push(row(b.headers))
      b.rows.forEach((r) => children.push(row(r)))
      if (children.length === 0) children.push(row([]))
      return [
        {
          object: 'block',
          type: 'table',
          table: { table_width: cols, has_column_header: b.headers.length > 0, has_row_header: false, children },
        },
      ]
    }
    case 'image':
      // 对话图多为临时签名 URL，Notion 拉外链图易 403 致整批失败 → 安全起见作链接段落（核心映射不含 image）。
      return [
        {
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [{ type: 'text', text: { content: `🖼 ${b.alt || exportLabels(locale).image}`, link: isHttp(b.src) ? { url: b.src } : null } }],
          },
        },
      ]
    case 'math':
      return [{ object: 'block', type: 'equation', equation: { expression: b.latex } }]
    case 'svg':
      // Notion 无内联 SVG / 矢量块 → 文本占位（核心映射不内嵌矢量图，避免外链/上传复杂度）。
      return [{ object: 'block', type: 'paragraph', paragraph: { rich_text: plainText(b.alt ? `🖼 ${exportLabels(locale).vectorImage}: ${b.alt}` : `🖼 ${exportLabels(locale).vectorImage}`) } }]
    case 'thinking':
      return [
        {
          object: 'block',
          type: 'toggle',
          toggle: { rich_text: [{ type: 'text', text: { content: exportLabels(locale).thinking, link: null } }], children: b.blocks.flatMap((x) => blockToNotion(x, locale)) },
        },
      ]
    case 'html':
      return [{ object: 'block', type: 'paragraph', paragraph: { rich_text: plainText(stripTags(b.html)) } }]
  }
}

function messageBlocks(m: Message, locale: LocaleCode): NotionBlock[] {
  return [
    { object: 'block', type: 'heading_3', heading_3: { rich_text: [{ type: 'text', text: { content: roleLabel(m.role, locale), link: null } }] } },
    ...m.content.flatMap((b) => blockToNotion(b, locale)),
    { object: 'block', type: 'divider', divider: {} },
  ]
}

/** 整段对话 → Notion 页面子块数组（标题作页面属性，不在此）。locale 本地化角色名等标签，默认 'en'。 */
export function buildNotionBlocks(conv: Conversation, locale: LocaleCode = 'en'): NotionBlock[] {
  const blocks: NotionBlock[] = []
  if (conv.preface?.trim()) {
    conv.preface
      .trim()
      .split(/\n{2,}/)
      .forEach((p) => blocks.push({ object: 'block', type: 'quote', quote: { rich_text: plainText(p.trim()) } }))
  }
  conv.messages.forEach((m) => blocks.push(...messageBlocks(m, locale)))
  return blocks
}
