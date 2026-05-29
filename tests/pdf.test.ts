import { describe, expect, it } from 'vitest'
import type { Conversation } from '@/shared/conversation'
import { buildDocDefinition } from '@/shared/pdf/doc-definition'

const conv: Conversation = {
  schemaVersion: 1,
  platform: 'chatgpt',
  title: 'PDF 测试',
  url: 'https://chatgpt.com/c/x',
  capturedAt: '2026-05-29T10:00:00.000Z',
  messages: [
    { id: 'u', role: 'user', content: [{ type: 'paragraph', text: '带 **粗体** 的问题' }] },
    {
      id: 'a',
      role: 'assistant',
      content: [
        { type: 'heading', level: 2, text: '答' },
        { type: 'code', language: 'js', code: 'const a = 1' },
        { type: 'table', headers: ['h'], rows: [['c']] },
        { type: 'list', ordered: true, items: [{ text: 'one' }] },
      ],
    },
  ],
}

describe('buildDocDefinition', () => {
  const dd = buildDocDefinition(conv)
  const json = JSON.stringify(dd)

  it('produces a non-empty content array with A4 + Roboto defaults', () => {
    expect(Array.isArray(dd.content)).toBe(true)
    expect(dd.pageSize).toBe('A4')
    expect(dd.defaultStyle?.font).toBe('Roboto')
  })
  it('includes the title and meta', () => {
    expect(json).toContain('PDF 测试')
    expect(json).toContain('ChatGPT')
  })
  it('parses inline bold into a run', () => {
    expect(json).toContain('"bold":true')
  })
  it('renders code (syntax-highlighted runs) and list as ol', () => {
    // 代码经 highlight.js 拆成着色 run，故按 token 断言而非整串
    expect(json).toContain('const')
    expect(json).toContain('"ol"')
  })
  it('honors pageSize option', () => {
    expect(buildDocDefinition(conv, { pageSize: 'LETTER' }).pageSize).toBe('LETTER')
  })
})
