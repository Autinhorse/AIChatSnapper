import { describe, expect, it } from 'vitest'
import { parseInline } from '@/shared/inline'

describe('parseInline', () => {
  it('plain text → single run', () => {
    expect(parseInline('hello world')).toEqual([{ text: 'hello world' }])
  })
  it('bold', () => {
    expect(parseInline('a **b** c')).toEqual([{ text: 'a ' }, { text: 'b', bold: true }, { text: ' c' }])
  })
  it('inline code', () => {
    expect(parseInline('run `npm test` now')).toEqual([
      { text: 'run ' },
      { text: 'npm test', code: true },
      { text: ' now' },
    ])
  })
  it('link', () => {
    expect(parseInline('see [docs](https://x.io)')).toEqual([
      { text: 'see ' },
      { text: 'docs', link: 'https://x.io' },
    ])
  })
  it('italic', () => {
    expect(parseInline('an _emphasis_ word')).toEqual([
      { text: 'an ' },
      { text: 'emphasis', italic: true },
      { text: ' word' },
    ])
  })
  it('inline math $...$ → math run with delimiters stripped', () => {
    expect(parseInline('能量 $E$ 守恒')).toEqual([
      { text: '能量 ' },
      { text: 'E', math: true },
      { text: ' 守恒' },
    ])
  })

  it('nested: bold-wrapped inline math (Gemini **$E$**) → bold+math run', () => {
    expect(parseInline('**$E$**：能量')).toEqual([
      { text: 'E', bold: true, math: true },
      { text: '：能量' },
    ])
  })

  it('nested: bold math then plain inline math on one line', () => {
    const runs = parseInline('**$c$**：光速约 $3 \\times 10^8$')
    expect(runs[0]).toEqual({ text: 'c', bold: true, math: true })
    expect(runs.some((r) => r.math && !r.bold && r.text.includes('times'))).toBe(true)
  })

  it('picks earliest match across types', () => {
    const runs = parseInline('`x` and **y**')
    expect(runs[0]).toEqual({ text: 'x', code: true })
    expect(runs.some((r) => r.bold && r.text === 'y')).toBe(true)
  })
})
