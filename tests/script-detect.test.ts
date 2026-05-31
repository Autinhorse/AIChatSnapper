import { describe, expect, it } from 'vitest'
import { Packer } from 'docx'
import type { Conversation } from '@/shared/conversation'
import { hasArabic, hasCJK, conversationHasArabic, conversationHasCJK } from '@/shared/cjk'
import { buildDocx } from '@/shared/docx/doc-builder'

const base: Omit<Conversation, 'messages'> = {
  schemaVersion: 1,
  platform: 'chatgpt',
  title: 't',
  url: 'u',
  capturedAt: '2026-05-31T00:00:00.000Z',
}

describe('script detection', () => {
  it('hasArabic / hasCJK on plain text', () => {
    expect(hasArabic('مرحبا بالعالم')).toBe(true)
    expect(hasArabic('hello world')).toBe(false)
    expect(hasCJK('你好世界')).toBe(true)
    expect(hasCJK('hello')).toBe(false)
    // 互不误判
    expect(hasCJK('مرحبا')).toBe(false)
    expect(hasArabic('你好')).toBe(false)
  })

  it('conversationHasArabic walks blocks + title + preface', () => {
    const arab: Conversation = { ...base, messages: [{ id: 'a', role: 'assistant', content: [{ type: 'paragraph', text: 'هذا اختبار' }] }] }
    expect(conversationHasArabic(arab)).toBe(true)
    expect(conversationHasCJK(arab)).toBe(false)

    const latin: Conversation = { ...base, messages: [{ id: 'a', role: 'user', content: [{ type: 'paragraph', text: 'just english' }] }] }
    expect(conversationHasArabic(latin)).toBe(false)

    // preface / title 也算
    expect(conversationHasArabic({ ...latin, preface: 'مقدمة' })).toBe(true)
    expect(conversationHasArabic({ ...latin, title: 'عنوان' })).toBe(true)
  })
})

describe('docx Arabic (RTL)', () => {
  it('packs Arabic content without throwing', async () => {
    const arab: Conversation = {
      ...base,
      title: 'محادثة',
      messages: [
        { id: 'u', role: 'user', content: [{ type: 'paragraph', text: 'ما هي النظرية النسبية؟' }] },
        { id: 'a', role: 'assistant', content: [{ type: 'paragraph', text: 'النسبية نظرية فيزيائية.' }] },
      ],
    }
    const buf = await Packer.toBuffer(buildDocx(arab))
    expect(buf.byteLength).toBeGreaterThan(500)
  })
})
