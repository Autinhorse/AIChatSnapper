import type { Conversation, ContentBlock, ListBlock, TableBlock } from '@/shared/conversation'
import { platformName, roleLabel } from './common'

// Markdown 导出：基于统一 ConversationModel 序列化。
// 目标是 Obsidian / Typora / GitHub 等通吃：GFM 表格、围栏代码（含语言）、
// 块公式 $$、原文 LaTeX 保留（行内 $..$ 已在 walker 内联进文本）。

export function serializeMarkdown(conv: Conversation): string {
  const head = [
    `# ${conv.title}`,
    '',
    `> **来源**：${platformName(conv.platform)} · ${conv.url}`,
    `> **导出时间**：${conv.capturedAt}`,
    conv.model ? `> **模型**：${conv.model}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  const body = conv.messages
    .map((m) => `**${roleLabel(m.role)}**\n\n${blocksToMd(m.content)}`)
    .join('\n\n---\n\n')

  const preface = conv.preface?.trim() ? `${conv.preface.trim()}\n\n---\n\n` : ''
  return `${head}\n\n---\n\n${preface}${body}\n`
}

function blocksToMd(blocks: ContentBlock[]): string {
  return blocks
    .map(blockToMd)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .join('\n\n')
}

function blockToMd(b: ContentBlock): string {
  switch (b.type) {
    case 'paragraph':
      return b.text
    case 'heading':
      return `${'#'.repeat(b.level)} ${b.text}`
    case 'code':
      return fence(b.code, b.language)
    case 'list':
      return listToMd(b, '')
    case 'quote':
      // 引用内可含富内容 → 递归序列化后逐行加 `> ` 前缀。
      return blocksToMd(b.blocks)
        .split('\n')
        .map((line) => (line ? `> ${line}` : '>'))
        .join('\n')
    case 'table':
      return tableToMd(b)
    case 'image':
      return `![${b.alt}](${b.src})`
    case 'math':
      return `$$\n${b.latex}\n$$`
    case 'svg':
      // Markdown 支持内联 HTML → 直接保留 SVG 源（渲染器/浏览器可矢量显示）。
      return b.svg
    case 'thinking':
      return `<details>\n<summary>思考过程</summary>\n\n${blocksToMd(b.blocks)}\n\n</details>`
    case 'html':
      return b.html
  }
}

/** 围栏代码块。反引号数取「内容最长连续反引号 + 1」且 ≥3，避免代码含 ``` 时破栏。 */
function fence(code: string, language: string | null): string {
  const runs = code.match(/`+/g)
  const ticks = '`'.repeat(Math.max(3, (runs ? Math.max(...runs.map((r) => r.length)) : 0) + 1))
  return `${ticks}${language ?? ''}\n${code}\n${ticks}`
}

// indent = 当前列表的缩进前缀。子列表按「父标记宽度 + 1 空格」对齐（CommonMark 要求）。
function listToMd(list: ListBlock, indent: string): string {
  const lines: string[] = []
  list.items.forEach((item, i) => {
    const marker = list.ordered ? `${i + 1}.` : '-'
    lines.push(`${indent}${marker} ${item.text}`)
    if (item.sublist) lines.push(listToMd(item.sublist, indent + ' '.repeat(marker.length + 1)))
  })
  return lines.join('\n')
}

function tableToMd(t: TableBlock): string {
  const esc = (s: string): string => s.replace(/\|/g, '\\|').replace(/\n/g, '<br>')
  const cols = Math.max(t.headers.length, ...t.rows.map((r) => r.length), 1)
  const pad = (arr: string[]): string[] => {
    const a = arr.slice()
    while (a.length < cols) a.push('')
    return a
  }
  const header = `| ${pad(t.headers).map(esc).join(' | ')} |`
  const sep = `| ${Array<string>(cols).fill('---').join(' | ')} |`
  const rows = t.rows.map((r) => `| ${pad(r).map(esc).join(' | ')} |`)
  return [header, sep, ...rows].join('\n')
}
