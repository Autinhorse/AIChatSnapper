import type { Conversation, ContentBlock, ListBlock, TableBlock } from '@/shared/conversation'
import { platformName, roleLabel } from './common'
import { latexToUnicode } from '@/shared/latex-unicode'

// 纯文本导出：去除内联 Markdown 标记，输出可读的朴素文本。最基础的存档格式。

const SEP = '─'.repeat(48)

export function serializeTxt(conv: Conversation): string {
  const head = [
    conv.title,
    `来源: ${platformName(conv.platform)} · ${conv.url}`,
    `导出时间: ${conv.capturedAt}`,
    conv.model ? `模型: ${conv.model}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  const body = conv.messages
    .map((m) => `【${roleLabel(m.role)}】\n${blocksToTxt(m.content)}`)
    .join(`\n\n${SEP}\n\n`)

  const preface = conv.preface?.trim() ? `${conv.preface.trim()}\n\n${SEP}\n\n` : ''
  return `${head}\n\n${SEP}\n\n${preface}${body}\n`
}

function blocksToTxt(blocks: ContentBlock[]): string {
  return blocks
    .map(blockToTxt)
    .map((s) => s.replace(/\s+$/, ''))
    .filter((s) => s.length > 0)
    .join('\n\n')
}

function blockToTxt(b: ContentBlock): string {
  switch (b.type) {
    case 'paragraph':
      return stripInline(b.text)
    case 'heading':
      return stripInline(b.text)
    case 'code':
      return b.code
    case 'list':
      return listToTxt(b, '')
    case 'quote':
      return blocksToTxt(b.blocks)
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n')
    case 'table':
      return tableToTxt(b)
    case 'image':
      return b.alt ? `[图片: ${b.alt}] ${b.src}` : `[图片] ${b.src}`
    case 'math':
      return latexToUnicode(b.latex)
    case 'svg':
      return b.alt ? `[矢量图形: ${b.alt}]` : '[矢量图形]'
    case 'thinking':
      return `[思考过程]\n${blocksToTxt(b.blocks)}`
    case 'html':
      return stripTags(b.html)
  }
}

function listToTxt(list: ListBlock, indent: string): string {
  const lines: string[] = []
  list.items.forEach((item, i) => {
    const marker = list.ordered ? `${i + 1}.` : '•'
    lines.push(`${indent}${marker} ${stripInline(item.text)}`)
    if (item.sublist) lines.push(listToTxt(item.sublist, indent + ' '.repeat(marker.length + 1)))
  })
  return lines.join('\n')
}

function tableToTxt(t: TableBlock): string {
  const rowToLine = (cells: string[]): string => cells.map((c) => stripInline(c).replace(/\n/g, ' ')).join(' | ')
  const lines: string[] = []
  if (t.headers.length) lines.push(rowToLine(t.headers))
  t.rows.forEach((r) => lines.push(rowToLine(r)))
  return lines.join('\n')
}

/** 去掉内联 Markdown 标记，保留可读文本（链接保留 url）。$..$ 公式原样保留。 */
function stripInline(s: string): string {
  return s
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/\$([^$\n]+)\$/g, (_m, x: string) => latexToUnicode(x))
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1$2')
    .replace(/(^|[^_])_([^_]+)_/g, '$1$2')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
