import { describe, expect, it } from 'vitest'
import { latexToUnicode } from '@/shared/latex-unicode'

describe('latexToUnicode', () => {
  it('greek letters', () => {
    expect(latexToUnicode('\\alpha')).toBe('α')
    expect(latexToUnicode('\\Psi')).toBe('Ψ')
    expect(latexToUnicode('\\pi')).toBe('π')
  })
  it('symbols', () => {
    expect(latexToUnicode('\\hbar')).toBe('ℏ')
    expect(latexToUnicode('\\partial')).toBe('∂')
    expect(latexToUnicode('\\times')).toBe('×')
  })
  it('superscripts and subscripts', () => {
    expect(latexToUnicode('E=mc^2')).toBe('E=mc²')
    expect(latexToUnicode('x_0')).toBe('x₀')
    expect(latexToUnicode('a^{10}')).toBe('a¹⁰')
  })
  it('accents use precomposed chars (no floating combining marks)', () => {
    expect(latexToUnicode('\\hat{H}')).toBe('Ĥ') // precomposed Ĥ (U+0124)
    expect(latexToUnicode('\\bar{x}')).toBe('x') // no precomposed circumflex-x → bare letter
    expect(latexToUnicode('\\vec{v}')).toBe('v')
  })
  it('keeps surrounding non-math chars', () => {
    expect(latexToUnicode('\\Psi(x,t)')).toBe('Ψ(x,t)')
  })
  it('frac and sqrt fallback', () => {
    expect(latexToUnicode('\\frac{a}{b}')).toBe('(a)/(b)')
    expect(latexToUnicode('\\sqrt{2}')).toBe('√(2)')
  })
  it('unknown command degrades to its name (no backslash)', () => {
    expect(latexToUnicode('\\foobar')).toBe('foobar')
  })
})
