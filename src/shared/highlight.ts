// 代码语法高亮 → 着色 run 序列。共享层：PDF(M5) 现用，Word(M6) 复用。
// highlight.js 是纯字符串处理（无 DOM），故本模块可 vitest 测。
// hljs 输出嵌套 <span class="hljs-*"> HTML；用栈式解析（不依赖 DOM）转成 {text,color} run。

import hljs from 'highlight.js'

export interface ColorRun {
  text: string
  /** 十六进制色；缺省为正文色（由消费者决定）。 */
  color?: string
}

// GitHub 浅色主题配色（代码块底色为浅灰 #f3f4f6）。按 hljs class 首段映射。
const COLORS: Record<string, string> = {
  'hljs-keyword': '#d73a49',
  'hljs-built_in': '#6f42c1',
  'hljs-type': '#d73a49',
  'hljs-literal': '#005cc5',
  'hljs-number': '#005cc5',
  'hljs-string': '#032f62',
  'hljs-regexp': '#032f62',
  'hljs-comment': '#6a737d',
  'hljs-quote': '#6a737d',
  'hljs-doctag': '#d73a49',
  'hljs-meta': '#6a737d',
  'hljs-title': '#6f42c1',
  'hljs-function': '#6f42c1',
  'hljs-section': '#22863a',
  'hljs-tag': '#22863a',
  'hljs-name': '#22863a',
  'hljs-selector-tag': '#22863a',
  'hljs-attr': '#005cc5',
  'hljs-attribute': '#005cc5',
  'hljs-variable': '#e36209',
  'hljs-template-variable': '#e36209',
  'hljs-symbol': '#e36209',
  'hljs-bullet': '#e36209',
  'hljs-params': '#24292e',
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
}

function parseHljs(html: string): ColorRun[] {
  const runs: ColorRun[] = []
  const stack: (string | undefined)[] = []
  const re = /<span class="([^"]*)">|<\/span>|([^<]+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(html)) !== null) {
    if (m[1] !== undefined) {
      const cls = m[1].split(' ')[0]
      stack.push(COLORS[cls] ?? stack[stack.length - 1])
    } else if (m[2] !== undefined) {
      const text = decodeEntities(m[2])
      if (text) runs.push({ text, color: stack[stack.length - 1] })
    } else {
      stack.pop() // </span>
    }
  }
  return runs
}

function normalizeLang(language: string | null): string | null {
  if (!language) return null
  const l = language.toLowerCase()
  if (l === 'text' || l === 'plaintext' || l === 'plain' || l === 'txt') return null
  return hljs.getLanguage(l) ? l : null // getLanguage 解析别名（js→javascript 等）
}

/** 把代码高亮为着色 run。未知语言 / 纯文本 → 单个无色 run。 */
export function highlightToRuns(code: string, language: string | null): ColorRun[] {
  const lang = normalizeLang(language)
  if (!lang) return [{ text: code }]
  try {
    const { value } = hljs.highlight(code, { language: lang, ignoreIllegals: true })
    const runs = parseHljs(value)
    return runs.length ? runs : [{ text: code }]
  } catch {
    return [{ text: code }]
  }
}
