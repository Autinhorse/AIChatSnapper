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

describe('PDF customization (M10)', () => {
  it('applies margin presets', () => {
    expect(buildDocDefinition(conv, { margin: 'narrow' }).pageMargins).toEqual([28, 28, 28, 40])
    expect(buildDocDefinition(conv, { margin: 'wide' }).pageMargins).toEqual([64, 56, 64, 64])
    expect(buildDocDefinition(conv).pageMargins).toEqual([40, 40, 40, 50]) // 默认 normal
  })

  it('scales base font size', () => {
    expect(buildDocDefinition(conv, { fontSize: 13 }).defaultStyle?.fontSize).toBe(13)
    // 标题按比例放大（18 * 13/10 = 23.4 → 23）
    const styles = buildDocDefinition(conv, { fontSize: 13 }).styles as Record<string, { fontSize: number }>
    expect(styles.title.fontSize).toBe(23)
  })

  it('dark theme adds a page background and light text', () => {
    const dd = buildDocDefinition(conv, { theme: 'dark' })
    expect(typeof dd.background).toBe('function')
    expect(dd.defaultStyle?.color).toBe('#e5e7eb')
    // 浅色无整页背景
    expect(buildDocDefinition(conv, { theme: 'light' }).background).toBeUndefined()
  })

  it('toc adds a table-of-contents node and marks user turns as tocItem', () => {
    const json = JSON.stringify(buildDocDefinition(conv, { toc: true }))
    expect(json).toContain('"toc"')
    expect(json).toContain('"tocItem":true')
    // 关闭时无 toc
    expect(JSON.stringify(buildDocDefinition(conv, { toc: false }))).not.toContain('"toc"')
  })

  it('headerMeta:false hides source/time meta lines but keeps the title', () => {
    const json = JSON.stringify(buildDocDefinition(conv, { headerMeta: false }))
    expect(json).toContain('PDF 测试') // 标题仍在
    expect(json).not.toContain('导出时间')
    expect(JSON.stringify(buildDocDefinition(conv, { headerMeta: true }))).toContain('导出时间')
  })
})

describe('math rendering', () => {
  const mathConv: Conversation = {
    ...conv,
    messages: [{ id: 'm', role: 'assistant', content: [{ type: 'math', latex: 'E=mc^2' }] }],
  }
  it('falls back to Unicode text when no renderer is provided', () => {
    expect(JSON.stringify(buildDocDefinition(mathConv))).toContain('E=mc²')
  })
  it('renders inline $..$ math as italic text, no visible dollar signs', () => {
    const c: Conversation = { ...conv, messages: [{ id: 'm', role: 'assistant', content: [{ type: 'paragraph', text: '能量 $E$ 守恒' }] }] }
    const json = JSON.stringify(buildDocDefinition(c))
    expect(json).not.toContain('$E$')
    expect(json).toContain('"italics":true')
  })
  it('uses the injected renderer to emit an svg block (注入主题色 fill)', () => {
    const dd = buildDocDefinition(mathConv, { renderMath: () => ({ svg: '<svg id="x"/>', width: 42 }) })
    const json = JSON.stringify(dd)
    // colorizeSvg 给根 svg 注入主题文字色 fill（浅色主题 #111827），其余原样保留。
    expect(json).toContain('<svg fill=\\"#111827\\" id=\\"x\\"/>')
    expect(json).toContain('"width":42')
  })

  // 回归：CJK PDF 用 NotoSansSC，它缺上标 ⁸/下标 ₁ 等字形（pdfmake 不做字体内回退 → 方框）。
  // 行内公式须按字体降级为 ^x/_x，绝不能在 NotoSansSC 文档里残留缺字形 Unicode。
  it('CJK font (NotoSansSC) degrades unsupported inline sub/superscripts to ascii (no tofu)', () => {
    const c: Conversation = {
      ...conv,
      messages: [
        {
          id: 'm',
          role: 'assistant',
          content: [
            { type: 'list', ordered: false, items: [{ text: '光速 ≈ $3 \\times 10^8$ m/s，引力 $G m_1 m_2$' }] },
          ],
        },
      ],
    }
    const json = JSON.stringify(buildDocDefinition(c, { font: 'NotoSansSC' }))
    // 缺字形的上标 ⁸ / 下标 ₁₂ 不得出现；应降级为 10^8 / m_1 m_2
    expect(/[⁸₁₂]/.test(json)).toBe(false)
    expect(json).toContain('10^8')
    expect(json).toContain('m_1 m_2')
  })

  it('Latin font (Roboto) keeps pretty numeric sub/superscripts', () => {
    const c: Conversation = {
      ...conv,
      messages: [{ id: 'm', role: 'assistant', content: [{ type: 'paragraph', text: '引力 $G m_1 m_2 / r^2$' }] }],
    }
    const json = JSON.stringify(buildDocDefinition(c, { font: 'Roboto' }))
    expect(json).toContain('m₁ m₂')
    expect(json).toContain('r²')
  })

  // 回归：对话原文里【字面书写的 Unicode 下标】（ChatGPT 直接写 m₁/m₂，非 $..$）在 CJK PDF 里曾是方框。
  it('CJK font degrades literal (non-LaTeX) unicode subscripts in prose', () => {
    const c: Conversation = {
      ...conv,
      messages: [
        {
          id: 'm',
          role: 'assistant',
          content: [{ type: 'list', ordered: false, items: [{ text: 'm₁, m₂：物体质量（kg）' }] }],
        },
      ],
    }
    const json = JSON.stringify(buildDocDefinition(c, { font: 'NotoSansSC' }))
    expect(/[₀-₟]/.test(json)).toBe(false) // 无残留下标块字形
    expect(json).toContain('m_1, m_2')
  })
})
