import { describe, expect, it } from 'vitest'
import { degradeScripts, latexToUnicode } from '@/shared/latex-unicode'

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
  it('accents drop to bare letter (font-safe across CJK/Latin fonts)', () => {
    expect(latexToUnicode('\\hat{H}')).toBe('H')
    expect(latexToUnicode('\\bar{x}')).toBe('x')
    expect(latexToUnicode('\\vec{v}')).toBe('v')
    expect(latexToUnicode('\\dot{q}')).toBe('q')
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

  // 按字体真实字形覆盖过滤上下标（pdfmake 不做字体内回退，缺字形会显示方框）。
  // NotoSansSC：上标仅 ¹²³⁴、无下标；缺字形降级 ^x/_x。Roboto：数字上下标齐全，仅缺字母下标。
  describe('font-aware sub/superscript degradation (avoids tofu boxes)', () => {
    it('NotoSansSC keeps ¹²³, degrades the glyphs it lacks', () => {
      // ² 在 NotoSansSC 里有 → 保留
      expect(latexToUnicode('E = mc^2', 'NotoSansSC')).toBe('E = mc²')
      // 下标块全缺 → m₁m₂ 降级为 m_1 m_2，r² 保留
      expect(latexToUnicode('F = G\\frac{m_1 m_2}{r^2}', 'NotoSansSC')).toBe('F = G(m_1 m_2)/(r²)')
      // ⁸ 缺 → 10^8；\text{} 取内部，\times→×，\,→空格
      expect(latexToUnicode('3 \\times 10^8 \\, \\text{m/s}', 'NotoSansSC')).toBe('3 × 10^8 m/s')
      // 上标组 ^{-11}：- 与 8 类不在安全集 → 整组降级 ^(-11)
      expect(latexToUnicode('10^{-11}', 'NotoSansSC')).toBe('10^(-11)')
      // 不应残留任何缺字形的上下标 Unicode（U+2080–209F 区 + 缺的上标）
      const noto = latexToUnicode('a_1 b_k 10^8 x^{-2}', 'NotoSansSC')
      expect(/[₀-₟⁰⁵-⁹⁺-⁾]/.test(noto)).toBe(false)
    })

    it('Roboto keeps numeric sub/superscripts, degrades only letter subscripts', () => {
      expect(latexToUnicode('F = G\\frac{m_1 m_2}{r^2}', 'Roboto')).toBe('F = G(m₁ m₂)/(r²)')
      expect(latexToUnicode('10^{-11}', 'Roboto')).toBe('10⁻¹¹')
      // 字母下标 ₖ 在 Roboto 里缺 → E_k 降级 E_k
      expect(latexToUnicode('E_k', 'Roboto')).toBe('E_k')
    })

    it('no font → full Unicode (TXT path, system fonts cover it)', () => {
      // n 在全表里有下标映射（ₙ），NotoSansSC/Roboto 都缺它 → 正好对比
      expect(latexToUnicode('a_1 x_n 10^8')).toBe('a₁ xₙ 10⁸')
      expect(latexToUnicode('x_n', 'NotoSansSC')).toBe('x_n')
      expect(latexToUnicode('x_n', 'Roboto')).toBe('x_n')
    })
  })

  // degradeScripts：对话原文里【字面书写的 Unicode 上下标】按字体降级（latexToUnicode 管 LaTeX，此函数管 prose）。
  describe('degradeScripts (literal unicode sub/superscripts in prose)', () => {
    it('NotoSansSC degrades the literal subscripts it lacks (ChatGPT 写的 m₁, m₂)', () => {
      expect(degradeScripts('m₁, m₂：物体质量', 'NotoSansSC')).toBe('m_1, m_2：物体质量')
      // ² 在 NotoSansSC 里有 → 保留；⁸ 没有 → 降级
      expect(degradeScripts('面积 r² 与 10⁸', 'NotoSansSC')).toBe('面积 r² 与 10^8')
      // 连续同类并组
      expect(degradeScripts('x₁₂', 'NotoSansSC')).toBe('x_(12)')
      // 降级后不应残留下标块 Unicode
      expect(/[₀-₟]/.test(degradeScripts('H₂O, CO₂', 'NotoSansSC'))).toBe(false)
    })

    it('Roboto keeps numeric subscripts it has, degrades letter subscripts it lacks', () => {
      expect(degradeScripts('m₁, m₂', 'Roboto')).toBe('m₁, m₂')
      expect(degradeScripts('xₙ', 'Roboto')).toBe('x_n')
    })

    it('no font / plain text untouched', () => {
      expect(degradeScripts('m₁, m₂')).toBe('m₁, m₂')
      expect(degradeScripts('普通文本 no scripts', 'NotoSansSC')).toBe('普通文本 no scripts')
    })
  })
})
