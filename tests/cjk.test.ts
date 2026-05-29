import { describe, expect, it } from 'vitest'
import type { Conversation } from '@/shared/conversation'
import { conversationHasCJK, hasCJK } from '@/shared/cjk'

describe('hasCJK', () => {
  it('false for latin', () => expect(hasCJK('hello world 123')).toBe(false))
  it('true for hanzi', () => expect(hasCJK('export 中文')).toBe(true))
  it('true for kana', () => expect(hasCJK('こんにちは')).toBe(true))
  it('true for hangul', () => expect(hasCJK('안녕')).toBe(true))
})

function conv(messages: Conversation['messages'], title = 'T'): Conversation {
  return { schemaVersion: 1, platform: 'chatgpt', title, url: 'x', capturedAt: 'x', messages }
}

describe('conversationHasCJK', () => {
  it('false when all latin', () => {
    expect(conversationHasCJK(conv([{ id: '1', role: 'user', content: [{ type: 'paragraph', text: 'hello' }] }]))).toBe(false)
  })
  it('true via title', () => {
    expect(conversationHasCJK(conv([], '关于导出'))).toBe(true)
  })
  it('true via nested list', () => {
    expect(
      conversationHasCJK(
        conv([
          {
            id: '1',
            role: 'assistant',
            content: [
              { type: 'list', ordered: false, items: [{ text: 'a', sublist: { type: 'list', ordered: false, items: [{ text: '深层中文' }] } }] },
            ],
          },
        ]),
      ),
    ).toBe(true)
  })
  it('true via table cell', () => {
    expect(
      conversationHasCJK(conv([{ id: '1', role: 'assistant', content: [{ type: 'table', headers: ['h'], rows: [['值']] }] }])),
    ).toBe(true)
  })
})
