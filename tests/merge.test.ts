import { describe, expect, it } from 'vitest'
import type { Conversation } from '@/shared/conversation'
import { buildMergedConversation } from '@/shared/merge'

function conv(over: Partial<Conversation>): Conversation {
  return {
    schemaVersion: 1,
    platform: 'chatgpt',
    title: 'Untitled',
    url: '',
    capturedAt: '2026-06-01T10:00:00.000Z',
    messages: [{ id: 'm1', role: 'user', content: [{ type: 'paragraph', text: 'hi' }] }],
    ...over,
  }
}

const a = conv({ platform: 'claude', title: 'A', url: 'https://claude.ai/a', model: 'claude-3' })
const b = conv({
  platform: 'gemini',
  title: 'B',
  url: 'https://gemini.google.com/b',
  messages: [
    { id: 'm1', role: 'user', content: [{ type: 'paragraph', text: 'q' }] }, // 故意与 a 撞 ID
    { id: 'm2', role: 'assistant', content: [{ type: 'paragraph', text: 'ans' }] },
  ],
})

const OPTS = { title: 'Merged', capturedAt: '2026-06-22T00:00:00.000Z', locale: 'en' as const }

describe('buildMergedConversation', () => {
  it('prepends one system chapter divider per source, before its messages', () => {
    const m = buildMergedConversation([a, b], OPTS)
    // a: 1 divider + 1 msg；b: 1 divider + 2 msgs = 5
    expect(m.messages).toHaveLength(5)
    expect(m.messages[0].role).toBe('system')
    const heading = m.messages[0].content[0]
    expect(heading).toMatchObject({ type: 'heading', level: 1, text: '1. Claude · A' })
    expect(m.messages[1].role).toBe('user')
    expect(m.messages[2].role).toBe('system') // b 的分隔
    expect(m.messages[2].content[0]).toMatchObject({ text: '2. Gemini · B' })
  })

  it('re-ids child messages with chapter prefix so cross-conversation collisions are unique', () => {
    const m = buildMergedConversation([a, b], OPTS)
    const ids = m.messages.map((x) => x.id)
    expect(new Set(ids).size).toBe(ids.length) // 全唯一
    expect(ids).toContain('0-m1') // a 的 m1
    expect(ids).toContain('1-m1') // b 的 m1（原本与 a 撞，前缀后区分）
  })

  it('puts a chapter TOC in the preface by default, omits when toc:false', () => {
    expect(buildMergedConversation([a, b], OPTS).preface).toContain('1. Claude · A')
    expect(buildMergedConversation([a, b], { ...OPTS, toc: false }).preface).toBeUndefined()
  })

  it('carries title from options and leaves merged url empty; platform falls back to first', () => {
    const m = buildMergedConversation([a, b], OPTS)
    expect(m.title).toBe('Merged')
    expect(m.url).toBe('')
    expect(m.platform).toBe('claude')
  })
})
