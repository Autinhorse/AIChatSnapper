import { describe, expect, it } from 'vitest'
import { buildDocDefinition } from '@/shared/pdf/doc-definition'
import type { Conversation } from '@/shared/conversation'

const conv = (block: any): Conversation =>
  ({ title: 't', platform: 'chatgpt', url: 'x', capturedAt: '2026', messages: [{ role: 'assistant', content: [block] }] }) as any

function findContent(d: any, pred: (c: any) => boolean): any {
  const walk = (arr: any[]): any => {
    for (const c of arr) {
      if (pred(c)) return c
      if (Array.isArray(c?.stack)) { const r = walk(c.stack); if (r) return r }
    }
    return undefined
  }
  return walk(d.content)
}

describe('PDF 图片嵌入', () => {
  it('data URL 图片 → 嵌入 image 节点（fit 等比缩放）', () => {
    const d: any = buildDocDefinition(conv({ type: 'image', src: 'data:image/png;base64,iVBOR', alt: '图' }))
    const img = findContent(d, (c) => c.image)
    expect(img?.image).toBe('data:image/png;base64,iVBOR')
    expect(Array.isArray(img?.fit)).toBe(true)
  })

  it('http 图片（取字节失败）→ 链接占位，不嵌入', () => {
    const d: any = buildDocDefinition(conv({ type: 'image', src: 'https://x/y.png', alt: '图' }))
    expect(findContent(d, (c) => c.image)).toBeUndefined()
    expect(findContent(d, (c) => c.link === 'https://x/y.png')).toBeTruthy()
  })
})

describe('PDF 块公式着色（深色主题可见）', () => {
  const svg = '<svg viewBox="0 0 100 50"><path d="M0 0" fill="currentColor"/></svg>'
  it('深色主题：公式 SVG 注入浅色 fill（不再黑底黑字）', () => {
    const d: any = buildDocDefinition(conv({ type: 'math', latex: 'E=mc^2' }), {
      theme: 'dark',
      renderMath: () => ({ svg, width: 40 }),
    })
    const m = findContent(d, (c) => c.svg)
    expect(m.svg).not.toContain('currentColor') // 已替换为主题色
    expect(m.svg).toContain('<svg fill="#e5e7eb"') // 深色主题文字色
  })

  it('浅色主题：注入深色 fill', () => {
    const d: any = buildDocDefinition(conv({ type: 'math', latex: 'E=mc^2' }), {
      theme: 'light',
      renderMath: () => ({ svg, width: 40 }),
    })
    const m = findContent(d, (c) => c.svg)
    expect(m.svg).toContain('<svg fill="#111827"')
  })
})
