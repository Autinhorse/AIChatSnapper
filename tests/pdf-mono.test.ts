import { describe, expect, it } from 'vitest'
import { buildDocDefinition } from '@/shared/pdf/doc-definition'
import type { Conversation } from '@/shared/conversation'

// 代码块等宽字体选择：纯 ASCII 代码用 'Mono'（JetBrainsMono，框线/缩进对齐）；
// 含 CJK 的代码块用默认字体（NotoSansSC，比例但能渲染中文，因 Mono 无中文字形）。
const conv = (code: string): Conversation =>
  ({ title: 't', platform: 'chatgpt', url: 'x', capturedAt: '2026', messages: [{ role: 'assistant', content: [{ type: 'code', language: null, code }] }] }) as any

// codeToContent 产出 table.body[0][0].stack；取其中带 font 的代码 run 容器。
function codeFontOf(d: any): string | undefined {
  const codeTable = d.content.find((c: any) => c.table && c.layout && typeof c.layout === 'object' && c.table.widths?.length === 1)
  const stack = codeTable?.table?.body?.[0]?.[0]?.stack
  return stack?.find((s: any) => Array.isArray(s.text))?.font
}

describe('PDF 代码块等宽字体选择', () => {
  it('monoFont 开 + 纯 ASCII 代码 → font=Mono', () => {
    const d = buildDocDefinition(conv('┌──┐\n│ab│\n└──┘'), { font: 'NotoSansSC', monoFont: true })
    expect(codeFontOf(d)).toBe('Mono')
  })

  it('monoFont 开 + 含 CJK 代码 → 用默认字体（不切 Mono，避免中文方框）', () => {
    const d = buildDocDefinition(conv('打印("中文")'), { font: 'NotoSansSC', monoFont: true })
    expect(codeFontOf(d)).toBe('NotoSansSC')
  })

  it('monoFont 关（等宽未就绪/下载失败）→ 回退默认字体', () => {
    const d = buildDocDefinition(conv('plain ascii code'), { font: 'Roboto', monoFont: false })
    expect(codeFontOf(d)).toBe('Roboto')
  })
})
