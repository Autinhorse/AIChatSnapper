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

// 各 PDF 字体对「上标/下标」Unicode 区块的真实字形覆盖（经 fonttools 实测，2026-05-30）。
// pdfmake 不做字体内回退 → 字体缺的码位在 PDF 里显示成方框（用户实测：CJK PDF 里 m₁/10⁸/10⁻¹¹ 全是方框）。
// 故按字体过滤 SUP/SUB 表：字体有的码位保留漂亮 Unicode，缺的落到下方既有 ASCII 降级路径（^x / _x，永远可读）。
//   NotoSansSC（唯一打包的 CJK 字体）：上标仅 ¹²³⁴，下标块完全没有。
//   Roboto（pdfmake 默认拉丁字体）：数字上下标 + 符号齐全，仅字母下标 ₐₑₒₓₜₙ 与上标 ⁱ 缺。
// undefined（TXT / 未登记的自定义字体）→ 不过滤，保留全 Unicode（系统字体覆盖足够）。
const FONT_SUP_SAFE: Record<string, string> = {
  NotoSansSC: '1234',
  Roboto: '0123456789+-=()n',
}
const FONT_SUB_SAFE: Record<string, string> = {
  NotoSansSC: '',
  Roboto: '0123456789+-=()',
}

/** 按字体安全集过滤映射表；safe=undefined 表示不过滤（全保留）。 */
function filterTable(master: Record<string, string>, safe: string | undefined): Record<string, string> {
  if (safe === undefined) return master
  const out: Record<string, string> = {}
  for (const ch of safe) if (ch in master) out[ch] = master[ch]
  return out
}

// Unicode 上/下标字符 → 基字符的反查表（SUP/SUB 的逆）。供 degradeScripts 用。
function invert(t: Record<string, string>): Record<string, string> {
  const o: Record<string, string> = {}
  for (const k in t) o[t[k]] = k
  return o
}
const SUP_REV = invert(SUP)
const SUB_REV = invert(SUB)

/**
 * 把【对话原文里字面书写的 Unicode 上/下标】中，当前字体缺字形的字符降级为 `^x`/`_x`（避免方框）。
 * 与 latexToUnicode 互补：后者管 `$..$` LaTeX 路径，本函数管 prose 里直接出现的 ₁²ₖ 等字符
 *（如 ChatGPT 写「m₁, m₂」、「H₂O」、「3×10⁸」）。字体支持的（如 NotoSansSC 的 ²³）原样保留。
 * font 省略 / 未登记 → 原样返回（TXT 与系统字体覆盖足够）。连续同类字符并成一组：`x₁₂`→`x_(12)`。
 */
export function degradeScripts(text: string, font?: string): string {
  if (font === undefined) return text
  const supSafe = FONT_SUP_SAFE[font]
  const subSafe = FONT_SUB_SAFE[font]
  if (supSafe === undefined && subSafe === undefined) return text // 未登记字体：不改
  let out = ''
  for (let i = 0; i < text.length; ) {
    const consumeRun = (rev: Record<string, string>, safe: string | undefined, marker: string): boolean => {
      if (safe === undefined) return false
      let j = i
      let base = ''
      while (j < text.length) {
        const b = rev[text[j]]
        if (b === undefined || safe.includes(b)) break // 非该类上下标，或字体支持该字形 → 停
        base += b
        j++
      }
      if (j === i) return false
      out += base.length === 1 ? `${marker}${base}` : `${marker}(${base})`
      i = j
      return true
    }
    if (consumeRun(SUP_REV, supSafe, '^')) continue
    if (consumeRun(SUB_REV, subSafe, '_')) continue
    out += text[i++]
  }
  return out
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

/**
 * 行内 LaTeX → Unicode 近似。`font` 为 PDF 当前字体名时，按其真实字形覆盖过滤上下标
 * （缺字形者降级为 `^x`/`_x`，避免方框）；省略 `font`（TXT 等）则保留全 Unicode。
 */
export function latexToUnicode(tex: string, font?: string): string {
  const sup = filterTable(SUP, font === undefined ? undefined : FONT_SUP_SAFE[font])
  const sub = filterTable(SUB, font === undefined ? undefined : FONT_SUB_SAFE[font])
  return convert(tex, sup, sub)
}

function convert(tex: string, SUP: Record<string, string>, SUB: Record<string, string>): string {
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
