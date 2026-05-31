import { describe, expect, it } from 'vitest'
import type { Conversation } from '@/shared/conversation'
import { blockToNotion, richText, buildNotionBlocks } from '@/shared/notion/blocks'
import { parsePageId } from '@/shared/notion/client'

describe('richText (inline → Notion rich_text)', () => {
  it('maps bold/italic/code annotations and links', () => {
    const rt = richText('普通 **粗** 和 `码` 和 [链接](https://a.co)')
    const bold = rt.find((r) => r.annotations?.bold)
    expect(bold?.text?.content).toBe('粗')
    expect(rt.find((r) => r.annotations?.code)?.text?.content).toBe('码')
    expect(rt.find((r) => r.text?.link)?.text?.link?.url).toBe('https://a.co')
  })
  it('maps inline $..$ to an equation rich_text item', () => {
    const rt = richText('能量 $E=mc^2$')
    expect(rt.some((r) => r.type === 'equation' && r.equation?.expression === 'E=mc^2')).toBe(true)
  })
  it('splits content longer than 2000 chars', () => {
    const rt = richText('x'.repeat(4500))
    expect(rt.length).toBe(3) // 2000+2000+500
    expect(rt.every((r) => (r.text?.content.length ?? 0) <= 2000)).toBe(true)
  })
})

describe('blockToNotion', () => {
  it('paragraph / heading / code(language) / equation', () => {
    expect(blockToNotion({ type: 'paragraph', text: 'hi' })[0].type).toBe('paragraph')
    expect(blockToNotion({ type: 'heading', level: 2, text: 'H' })[0].type).toBe('heading_2')
    expect(blockToNotion({ type: 'heading', level: 5, text: 'H' })[0].type).toBe('heading_3') // 4-6 → h3
    const code = blockToNotion({ type: 'code', language: 'js', code: 'a=1' })[0] as { code: { language: string } }
    expect(code.code.language).toBe('javascript') // 别名归一化
    const unknown = blockToNotion({ type: 'code', language: 'foolang', code: 'x' })[0] as { code: { language: string } }
    expect(unknown.code.language).toBe('plain text')
    const eq = blockToNotion({ type: 'math', latex: 'a^2' })[0] as { equation: { expression: string } }
    expect(eq.equation.expression).toBe('a^2')
  })

  it('list → one block per item with nested children', () => {
    const blocks = blockToNotion({
      type: 'list',
      ordered: false,
      items: [{ text: 'a', sublist: { type: 'list', ordered: true, items: [{ text: 'a1' }] } }, { text: 'b' }],
    })
    expect(blocks.length).toBe(2)
    expect(blocks[0].type).toBe('bulleted_list_item')
    const first = blocks[0] as { bulleted_list_item: { children?: { type: string }[] } }
    expect(first.bulleted_list_item.children?.[0].type).toBe('numbered_list_item')
  })

  it('table → table block with padded rows + header flag', () => {
    const t = blockToNotion({ type: 'table', headers: ['A', 'B'], rows: [['1']] })[0] as {
      table: { table_width: number; has_column_header: boolean; children: { table_row: { cells: unknown[] } }[] }
    }
    expect(t.table.table_width).toBe(2)
    expect(t.table.has_column_header).toBe(true)
    expect(t.table.children[1].table_row.cells.length).toBe(2) // 行补齐到 2 列
  })

  it('thinking → toggle with children', () => {
    const tg = blockToNotion({ type: 'thinking', blocks: [{ type: 'paragraph', text: 'r' }] })[0] as {
      type: string
      toggle: { children: unknown[] }
    }
    expect(tg.type).toBe('toggle')
    expect(tg.toggle.children.length).toBe(1)
  })
})

describe('buildNotionBlocks', () => {
  const conv: Conversation = {
    schemaVersion: 1,
    platform: 'chatgpt',
    title: 'T',
    url: 'u',
    capturedAt: '2026-05-31T00:00:00.000Z',
    preface: '前言',
    messages: [
      { id: 'u', role: 'user', content: [{ type: 'paragraph', text: 'Q' }] },
      { id: 'a', role: 'assistant', content: [{ type: 'paragraph', text: 'A' }] },
    ],
  }
  it('emits preface quote + per-message heading + divider', () => {
    const blocks = buildNotionBlocks(conv)
    expect(blocks[0].type).toBe('quote') // 前言
    expect(blocks.some((b) => b.type === 'heading_3')).toBe(true) // 角色抬头
    expect(blocks.some((b) => b.type === 'divider')).toBe(true)
  })
})

describe('parsePageId', () => {
  it('extracts 32-hex id from a Notion URL', () => {
    expect(parsePageId('https://www.notion.so/My-Page-1234567890abcdef1234567890abcdef')).toBe('1234567890abcdef1234567890abcdef')
  })
  it('accepts a dashed UUID', () => {
    expect(parsePageId('12345678-90ab-cdef-1234-567890abcdef')).toBe('1234567890abcdef1234567890abcdef')
  })
  it('returns null when no id present', () => {
    expect(parsePageId('not a page')).toBeNull()
  })
})
