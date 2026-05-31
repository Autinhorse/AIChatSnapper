import { describe, expect, it } from 'vitest'
import type { Conversation } from '@/shared/conversation'
import { previewBodyHtml, esc, buildCardHtml } from '@/shared/preview'
import { serialize } from '@/shared/serializers'
import { buildDocDefinition } from '@/shared/pdf/doc-definition'

const conv: Conversation = {
  schemaVersion: 1,
  platform: 'chatgpt',
  title: '预览测试',
  url: 'https://chatgpt.com/c/x',
  capturedAt: '2026-05-31T10:00:00.000Z',
  preface: '本文档由 AI Chat Snapper 导出。\n\n仅供参考。',
  messages: [
    { id: 'u', role: 'user', content: [{ type: 'paragraph', text: '带 **粗** 与 `码` 与 [链接](https://a.co)' }] },
    {
      id: 'a',
      role: 'assistant',
      content: [
        { type: 'heading', level: 2, text: '回答' },
        { type: 'code', language: 'js', code: 'const a = 1' },
        { type: 'list', ordered: false, items: [{ text: '项一' }] },
      ],
    },
  ],
}

describe('previewBodyHtml', () => {
  const html = previewBodyHtml(conv)
  it('renders roles and inline marks as HTML', () => {
    expect(html).toContain('role-user')
    expect(html).toContain('role-assistant')
    expect(html).toContain('<strong>粗</strong>')
    expect(html).toContain('<code>码</code>')
    expect(html).toContain('<a href="https://a.co"')
  })
  it('renders block structures', () => {
    expect(html).toContain('<h2>回答</h2>')
    expect(html).toContain('<pre')
    expect(html).toContain('<ul><li>项一</li></ul>')
  })
  it('escapes text content (no raw injection)', () => {
    const evil: Conversation = { ...conv, messages: [{ id: 'x', role: 'user', content: [{ type: 'paragraph', text: '<img src=x onerror=alert(1)>' }] }] }
    const out = previewBodyHtml(evil)
    expect(out).not.toContain('<img src=x')
    expect(out).toContain('&lt;img')
  })
  it('esc handles all special chars', () => {
    expect(esc('<a & "b">')).toBe('&lt;a &amp; &quot;b&quot;&gt;')
  })
})

describe('preface in serializers', () => {
  it('markdown includes the preface before the body', () => {
    const md = serialize(conv, 'markdown').content
    expect(md).toContain('本文档由 AI Chat Snapper 导出。')
    expect(md.indexOf('仅供参考。')).toBeLessThan(md.indexOf('带'))
  })
  it('txt includes the preface', () => {
    expect(serialize(conv, 'txt').content).toContain('仅供参考。')
  })
  it('json keeps preface field', () => {
    expect(serialize(conv, 'json').content).toContain('"preface"')
  })
  it('pdf renders preface paragraphs', () => {
    expect(JSON.stringify(buildDocDefinition(conv))).toContain('本文档由 AI Chat Snapper 导出。')
  })
  it('no preface → no leakage', () => {
    const noPreface: Conversation = { ...conv, preface: undefined }
    const md = serialize(noPreface, 'markdown').content
    expect(md).not.toContain('仅供参考。')
  })
})

describe('buildCardHtml (M13 share card)', () => {
  it('produces self-contained html with title, body and branding', () => {
    const html = buildCardHtml(conv)
    expect(html).toContain('<style>') // 内联样式自包含
    expect(html).toContain('预览测试') // 标题
    expect(html).toContain('<strong>粗</strong>') // 复用 previewBodyHtml
    expect(html).toContain('AI Chat Snapper · browserextensions.co/aichatsnapper') // 免费版署名
    expect(html).toContain('width:720px') // 默认宽度
  })
  it('honors width/theme/branding options', () => {
    const html = buildCardHtml(conv, { width: 600, theme: 'dark', branding: false })
    expect(html).toContain('width:600px')
    expect(html).toContain('#0b1220') // 深色背景
    expect(html).not.toContain('browserextensions.co/aichatsnapper') // 关闭署名
  })
})
