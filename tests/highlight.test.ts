import { describe, expect, it } from 'vitest'
import { highlightToRuns } from '@/shared/highlight'

describe('highlightToRuns', () => {
  it('plain text (no language) → single uncolored run', () => {
    expect(highlightToRuns('just text', null)).toEqual([{ text: 'just text' }])
  })

  it('unknown language → single uncolored run', () => {
    expect(highlightToRuns('whatever', 'no-such-lang')).toEqual([{ text: 'whatever' }])
  })

  it('reassembles to the exact original code', () => {
    const code = 'const a = 1\nfunction f(x) { return x + 1 }'
    const joined = highlightToRuns(code, 'javascript')
      .map((r) => r.text)
      .join('')
    expect(joined).toBe(code)
  })

  it('colors at least one token (keyword) for js', () => {
    const runs = highlightToRuns('const a = 1', 'js')
    expect(runs.some((r) => r.color)).toBe(true)
  })

  it('handles powershell (full hljs, not just common)', () => {
    const runs = highlightToRuns('irm https://x | iex', 'powershell')
    expect(runs.map((r) => r.text).join('')).toBe('irm https://x | iex')
  })

  it('decodes html entities (< > &) back to literals', () => {
    const code = 'if (a < b && c > d) {}'
    expect(
      highlightToRuns(code, 'javascript')
        .map((r) => r.text)
        .join(''),
    ).toBe(code)
  })
})
