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
// 重音：用【预组合字符】（如 \hat{H}→Ĥ U+0124），渲染可靠；无预组合的退化为裸字符
// （而非游离组合符——Roboto/Noto 常无法把组合符叠到字母上，会显示成多余符号/方框）。
const HAT: Record<string, string> = {
  a: 'â', e: 'ê', i: 'î', o: 'ô', u: 'û', y: 'ŷ', A: 'Â', E: 'Ê', I: 'Î', O: 'Ô', U: 'Û', Y: 'Ŷ',
  c: 'ĉ', g: 'ĝ', h: 'ĥ', j: 'ĵ', s: 'ŝ', w: 'ŵ', C: 'Ĉ', G: 'Ĝ', H: 'Ĥ', J: 'Ĵ', S: 'Ŝ', W: 'Ŵ',
}
const MACRON: Record<string, string> = {
  a: 'ā', e: 'ē', i: 'ī', o: 'ō', u: 'ū', y: 'ȳ', A: 'Ā', E: 'Ē', I: 'Ī', O: 'Ō', U: 'Ū', Y: 'Ȳ',
}
const TILDE: Record<string, string> = { a: 'ã', n: 'ñ', o: 'õ', i: 'ĩ', u: 'ũ', A: 'Ã', N: 'Ñ', O: 'Õ', I: 'Ĩ', U: 'Ũ' }
const DIAERESIS: Record<string, string> = { a: 'ä', e: 'ë', i: 'ï', o: 'ö', u: 'ü', y: 'ÿ', A: 'Ä', E: 'Ë', I: 'Ï', O: 'Ö', U: 'Ü', Y: 'Ÿ' }
const ACUTE: Record<string, string> = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', y: 'ý', A: 'Á', E: 'É', I: 'Í', O: 'Ó', U: 'Ú', Y: 'Ý', c: 'ć', n: 'ń', s: 'ś', z: 'ź' }
const GRAVE: Record<string, string> = { a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù', A: 'À', E: 'È', I: 'Ì', O: 'Ò', U: 'Ù' }
// 每个重音命令 → 预组合表（dot/vec/check 无常用预组合 → 空表 → 退化为裸字符）。
const ACCENTS: Record<string, Record<string, string>> = {
  hat: HAT, widehat: HAT, bar: MACRON, overline: MACRON, tilde: TILDE, widetilde: TILDE,
  ddot: DIAERESIS, acute: ACUTE, grave: GRAVE, dot: {}, vec: {}, check: {},
}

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
  // 重音：\hat{X} / \hat X → 预组合字符（无则退化为裸字符 X）
  s = s.replace(/\\([a-zA-Z]+)\s*\{([^{}]*)\}/g, (whole, name: string, body: string) => {
    const map = ACCENTS[name]
    if (!map) return whole // 非重音命令（text/mathrm/… 后续处理）
    return (body.length === 1 && map[body]) || body
  })
  s = s.replace(/\\(hat|bar|vec|tilde|dot|ddot|check|acute|grave|widehat|widetilde|overline)\s+(\S)/g, (_w, name: string, ch: string) => ACCENTS[name]?.[ch] ?? ch)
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
