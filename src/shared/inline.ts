// 内联 Markdown → 结构化 run 序列。供 PDF(M5) 与 Word(M6) 共享，各自映射到自己的富文本。
// 段落/标题/列表项的 text 字段是内联 Markdown（walker 产出），这里解析回 run。
// 支持：**粗**、_斜_、`码`、[文本](url)。$公式$ 暂作普通文本保留（PDF 数学在 M5-S4 单独处理）。

export interface InlineRun {
  text: string
  bold?: boolean
  italic?: boolean
  code?: boolean
  /** 链接地址；存在则该 run 是超链接。 */
  link?: string
  /** 行内公式（`$...$`）；text 为内部 LaTeX（不含 `$`）。消费方决定如何呈现（PDF 斜体近似、Word 可转图）。 */
  math?: boolean
}

interface Matched {
  index: number
  length: number
  run: InlineRun
}

// 各内联标记的匹配器（按出现位置取最近的一个）。
const MATCHERS: { re: RegExp; make: (m: RegExpExecArray) => InlineRun }[] = [
  { re: /`([^`]+)`/g, make: (m) => ({ text: m[1], code: true }) },
  { re: /\$([^$\n]+)\$/g, make: (m) => ({ text: m[1], math: true }) },
  { re: /\*\*([^*]+)\*\*/g, make: (m) => ({ text: m[1], bold: true }) },
  { re: /\[([^\]]+)\]\(([^)]+)\)/g, make: (m) => ({ text: m[1], link: m[2] }) },
  { re: /(?<![\w*])_([^_]+)_(?![\w*])/g, make: (m) => ({ text: m[1], italic: true }) },
]

export function parseInline(text: string): InlineRun[] {
  const runs: InlineRun[] = []
  let pos = 0

  while (pos < text.length) {
    let best: Matched | null = null
    for (const { re, make } of MATCHERS) {
      re.lastIndex = pos
      const m = re.exec(text)
      if (m && (best === null || m.index < best.index)) {
        best = { index: m.index, length: m[0].length, run: make(m) }
      }
    }
    if (best === null) {
      runs.push({ text: text.slice(pos) })
      break
    }
    if (best.index > pos) runs.push({ text: text.slice(pos, best.index) })
    runs.push(best.run)
    pos = best.index + best.length
  }

  return runs.filter((r) => r.text.length > 0)
}
