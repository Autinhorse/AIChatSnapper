import { describe, expect, it } from 'vitest'
import type { Conversation } from '@/shared/conversation'
import { serialize } from '@/shared/serializers'

const conv: Conversation = {
  schemaVersion: 1,
  platform: 'chatgpt',
  title: '序列化测试',
  url: 'https://chatgpt.com/c/x',
  capturedAt: '2026-05-29T10:00:00.000Z',
  messages: [
    { id: 'u', role: 'user', content: [{ type: 'paragraph', text: '问题 **重点**' }] },
    {
      id: 'a',
      role: 'assistant',
      content: [
        { type: 'heading', level: 2, text: '标题' },
        { type: 'code', language: 'js', code: 'const a = 1' },
        { type: 'code', language: 'text', code: '含 ``` 反引号' },
        {
          type: 'list',
          ordered: true,
          items: [{ text: 'A', sublist: { type: 'list', ordered: false, items: [{ text: 'a1' }] } }, { text: 'B' }],
        },
        { type: 'table', headers: ['h1', 'h2'], rows: [['c1', 'c2']] },
        { type: 'math', latex: 'E=mc^2' },
        { type: 'quote', blocks: [{ type: 'paragraph', text: '引用 `码`' }] },
      ],
    },
  ],
}

describe('markdown serializer', () => {
  const md = serialize(conv, 'markdown').content

  it('fences code with language', () => {
    expect(md).toContain('```js\nconst a = 1\n```')
  })
  it('escapes backtick collision with longer fence', () => {
    expect(md).toContain('````text\n含 ``` 反引号\n````')
  })
  it('indents nested list by parent marker width (3 for "1. ")', () => {
    expect(md).toContain('1. A\n   - a1')
  })
  it('emits GFM table with separator row', () => {
    expect(md).toContain('| h1 | h2 |\n| --- | --- |\n| c1 | c2 |')
  })
  it('block math and blockquote', () => {
    expect(md).toContain('$$\nE=mc^2\n$$')
    expect(md).toContain('> 引用 `码`')
  })
})

describe('txt serializer', () => {
  const txt = serialize(conv, 'txt').content
  it('strips inline markdown', () => {
    expect(txt).toContain('问题 重点')
    expect(txt).not.toContain('**')
  })
  it('keeps raw code', () => {
    expect(txt).toContain('const a = 1')
  })
})

describe('json serializer', () => {
  it('round-trips the model', () => {
    const parsed = JSON.parse(serialize(conv, 'json').content) as Conversation
    expect(parsed.messages).toHaveLength(2)
    expect(parsed.schemaVersion).toBe(1)
  })
})
