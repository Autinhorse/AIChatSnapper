// 行内 LaTeX → Unicode 近似。用于 PDF/TXT 的【行内公式】（pdfmake 无法在文本流内嵌 SVG，
// 块级公式才走 MathJax→SVG 矢量）。覆盖希腊字母、常见符号、上下标、重音；复杂结构尽力而为。
// MD 不用此函数（MD 保留原始 `$..$` 供 Obsidian/Typora 渲染）。

const GREEK: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η',
  theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', omicron: 'ο',
  pi: 'π', varpi: 'ϖ', rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ',
  phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ',
  Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
}

const SYMBOL: Record<string, string> = {
  hbar: 'ℏ', ell: 'ℓ', partial: '∂', nabla: '∇', infty: '∞', emptyset: '∅', aleph: 'ℵ',
  times: '×', div: '÷', cdot: '·', ast: '∗', star: '⋆', circ: '∘', bullet: '•',
  pm: '±', mp: '∓', oplus: '⊕', ominus: '⊖', otimes: '⊗', odot: '⊙',
  leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', equiv: '≡', approx: '≈', sim: '∼',
  cong: '≅', propto: '∝', ll: '≪', gg: '≫',
  rightarrow: '→', to: '→', leftarrow: '←', leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐',
  Leftrightarrow: '⇔', mapsto: '↦', uparrow: '↑', downarrow: '↓',
  sum: '∑', prod: '∏', int: '∫', oint: '∮', iint: '∬',
  in: '∈', notin: '∉', ni: '∋', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇',
  cup: '∪', cap: '∩', setminus: '∖', forall: '∀', exists: '∃', nexists: '∄', neg: '¬',
  land: '∧', wedge: '∧', lor: '∨', vee: '∨', oslash: '⊘',
  angle: '∠', perp: '⊥', parallel: '∥', triangle: '△', square: '□',
  langle: '⟨', rangle: '⟩', lceil: '⌈', rceil: '⌉', lfloor: '⌊', rfloor: '⌋',
  cdots: '⋯', ldots: '…', dots: '…', vdots: '⋮', ddots: '⋱',
  prime: '′', degree: '°', deg: '°', percent: '%', dagger: '†', infinity: '∞',
  Re: 'ℜ', Im: 'ℑ', wp: '℘', surd: '√',
}

const SUP: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ',
}
const SUB: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎', a: 'ₐ', e: 'ₑ', o: 'ₒ', x: 'ₓ', t: 'ₜ', n: 'ₙ',
}
// 重音：一律取【裸字符】（去掉 \hat/\vec/\bar… 的装饰）。
// 原因：行内公式整篇可能用 CJK 字体（NotoSansSC），它缺扩展拉丁的预组合字形（Ĥ=U+0124 渲染成空）
// 也无法叠加组合符（会显示游离符号/方框）。裸字母最稳、永远可读（块级公式仍是精确 SVG，不受影响）。
const ACCENT_NAMES = new Set([
  'hat', 'widehat', 'bar', 'overline', 'vec', 'tilde', 'widetilde', 'dot', 'ddot', 'check', 'acute', 'grave',
])

function mapEach(body: string, table: Record<string, string>): string | null {
  let out = ''
  for (const ch of body) {
    const m = table[ch]
    if (!m) return null
    out += m
  }
  return out
}

export function latexToUnicode(tex: string): string {
  let s = tex
  // 间距/装饰命令
  s = s.replace(/\\(left|right|displaystyle|textstyle|scriptstyle|big|Big|bigg|Bigg|mathstrut)\b/g, '')
  s = s.replace(/\\[,;!: ]/g, ' ').replace(/\\(quad|qquad)/g, '  ')
  // \frac{a}{b} → (a)/(b)
  s = s.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '($1)/($2)')
  // \sqrt{x} → √(x)
  s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, '√($1)')
  // 重音：\hat{X} / \hat X → 裸字符 X（去装饰）
  s = s.replace(/\\([a-zA-Z]+)\s*\{([^{}]*)\}/g, (whole, name: string, body: string) =>
    ACCENT_NAMES.has(name) ? body : whole,
  )
  s = s.replace(/\\(hat|bar|vec|tilde|dot|ddot|check|acute|grave|widehat|widetilde|overline)\s+(\S)/g, (_w, _name: string, ch: string) => ch)
  // 字体/文本命令取内部
  s = s.replace(/\\(text|mathrm|mathbf|mathit|mathsf|mathtt|operatorname|mathcal|mathbb|mathfrak|boldsymbol)\s*\{([^{}]*)\}/g, '$2')
  // 希腊字母 + 符号；未知命令保留名字（去反斜杠）
  s = s.replace(/\\([a-zA-Z]+)/g, (_w, name: string) => GREEK[name] ?? SYMBOL[name] ?? name)
  // 上标 ^{...} / ^x
  s = s.replace(/\^\{([^{}]*)\}/g, (_w, body: string) => mapEach(body, SUP) ?? `^(${body})`)
  s = s.replace(/\^(\S)/g, (_w, ch: string) => SUP[ch] ?? `^${ch}`)
  // 下标 _{...} / _x
  s = s.replace(/_\{([^{}]*)\}/g, (_w, body: string) => mapEach(body, SUB) ?? `_(${body})`)
  s = s.replace(/_(\S)/g, (_w, ch: string) => SUB[ch] ?? `_${ch}`)
  // 清理残留花括号 / 反斜杠 / 多余空格
  s = s.replace(/[{}]/g, '').replace(/\\/g, '').replace(/[ \t]+/g, ' ').trim()
  return s
}
