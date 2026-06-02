// PDF 专属：内嵌的文本字体（Roboto / NotoSansSC）不含 emoji 字形，pdfkit 也不渲染彩色 emoji →
// 对话里的 ✅🚀💡 等在 PDF 文本层会变方框/缺字。本模块把常见 emoji 按【当前 PDF 字体的真实字形覆盖】
// 降级为可渲染的替代符号；其余 emoji（astral 平面图形符号，文本字体必然没有）直接剔除，避免方框。
// 与 latex-unicode 的 degradeScripts 同源（按字体安全集降级），仅 PDF 路径调用——
// docx 靠 Word 本机 emoji 字体回退、TXT/MD/JSON 由系统字体渲染，皆保留原 emoji，不调用本函数。
//
// ⚠ 彩色做不到：pdfkit 不支持彩色 emoji 字体（COLR/CPAL/SBIX），✅ 只能降级为单色 ✓，不会是绿色。
// 字形覆盖经 @foliojs-fork/fontkit 实测（2026-06-02，jsDelivr 上 app 实际用的 TTF）：
//   NotoSansSC 有 ✓ ⚠ ★ → √ • × »；Roboto（仅拉丁、无 CJK 时用）只有 √ • × »（连 ✓ 都没有）。
// 新增打包字体时须复测并更新 GLYPH_SAFE。

// 各替代符号在 PDF 字体里的真实覆盖（仅列非 ASCII；ASCII 永远可渲染，不列）。
const GLYPH_SAFE: Record<string, Set<string>> = {
  NotoSansSC: new Set(['✓', '√', '⚠', '★', '→', '•', '×', '»']),
  Roboto: new Set(['√', '•', '×', '»']),
  // DejaVu Sans Mono（代码块等宽字体，fontkit 实测）：✓⚠★→√•×» 全有（覆盖广）。
  Mono: new Set(['✓', '√', '⚠', '★', '→', '•', '×', '»']),
}

// 常见 emoji → 候选替代符号（好看优先排序，最后一项必须是 ASCII 兜底，任何字体都能渲染）。
// 解析时取第一个「当前字体能渲染」的候选；都不行则用最后的 ASCII 兜底。
const EMOJI_MAP: Record<string, string[]> = {
  // 对号
  '✅': ['✓', '√', 'v'], '✔': ['✓', '√', 'v'], '☑': ['✓', '√', 'v'], '🗸': ['✓', '√', 'v'],
  // 叉号（✗/✕ 两字体都没有 → 用 ×）
  '❌': ['×', 'x'], '✖': ['×', 'x'], '✗': ['×', 'x'], '✘': ['×', 'x'],
  // 警告
  '⚠': ['⚠', '!'],
  // 星标
  '⭐': ['★', '*'], '✨': ['★', '*'], '🌟': ['★', '*'],
  // 箭头（→ 本身 Roboto 也没有，一并降级）
  '➡': ['→', '»', '>'], '→': ['→', '»', '>'], '▶': ['→', '»', '>'], '►': ['→', '»', '>'],
  // 圆点/方点项目符
  '🔹': ['•', '-'], '🔸': ['•', '-'], '▪': ['•', '-'], '▫': ['•', '-'], '◦': ['•', '-'], '‣': ['•', '-'],
}

// 快速判断：是否含 emoji / 可能缺字形的符号（含则才进逐字处理；纯文本直接返回）。
// \p{Extended_Pictographic} 覆盖 ✅✓⚠⭐✨➡ 及 astral emoji；显式块补 → ▶ ◦ ▪ ‣ 等非 pictographic 符号。
// 刻意不含常见 CJK 标点（—、""、…、• 等在 U+2000–2022），让普通文本走快速返回。
const HAS_EMOJI = /\p{Extended_Pictographic}|[‣←-⇿⌀-➿⬀-⯿■-◿☀-⛿]/u

// 变体选择符（U+FE0E/FE0F）/ ZWJ（U+200D）/ 肤色修饰（U+1F3FB–1F3FF）：先剥掉，使基字符可匹配或被剔除
// （如 ✔️ = ✔ + U+FE0F）。用 fromCodePoint 构造，避免源码里出现不可见字符。
const STRIP_MODIFIERS = new RegExp(
  `[${String.fromCodePoint(0xfe0e, 0xfe0f, 0x200d)}]|[\u{1F3FB}-\u{1F3FF}]`,
  'gu',
)

function pick(cands: string[], font: string): string {
  const safe = GLYPH_SAFE[font]
  for (const c of cands) {
    if (c.codePointAt(0)! < 128) return c // ASCII 永远可渲染
    if (safe && safe.has(c)) return c
  }
  return cands[cands.length - 1] // 约定最后一项为 ASCII 兜底
}

/**
 * 把文本里的 emoji 按 PDF 当前字体降级为可渲染符号，剔除无法渲染的 astral emoji。
 * font 省略（TXT 等非 PDF 场景）→ 原样返回（系统字体可渲染原 emoji）。
 * 未登记的字体 → 按「无可用替代符」处理，仍走 ASCII 兜底。
 */
export function degradeEmoji(text: string, font?: string): string {
  if (font === undefined) return text
  if (!HAS_EMOJI.test(text)) return text
  const s = text.replace(STRIP_MODIFIERS, '')
  let out = ''
  let justStripped = false // 上一个字符是被剔除的 emoji → 吞掉其紧邻的孤立空格
  for (const ch of s) {
    const cands = EMOJI_MAP[ch]
    if (cands) {
      out += pick(cands, font)
      justStripped = false
      continue
    }
    const cp = ch.codePointAt(0)!
    // astral 平面图形 emoji（🚀🔥💡😀…）：文本字体必无字形 → 剔除。
    // CJK 扩展 B+ 在 U+20000 起，不在此区间，不受影响。
    if (cp >= 0x1f000 && cp <= 0x1faff) {
      justStripped = true
      continue
    }
    // 紧跟在被剔除 emoji 后、且行首或前面已是空格的那个空格 → 一并丢弃，避免「🚀 起飞」→「 起飞」留前导空格。
    // 不无脑 trim：inline run 之间用于分隔的边界空格必须保留（如 "**粗** 文字" 的那个空格）。
    if (ch === ' ' && justStripped && (out === '' || out.endsWith(' '))) continue
    justStripped = false
    out += ch
  }
  return out
}
