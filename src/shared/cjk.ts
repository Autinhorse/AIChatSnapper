// 文字种类检测：对话是否含 CJK（决定 PDF 是否按需加载中文字体）/ 阿拉伯文（决定 Word RTL bidi、
// 后续 PDF 阿语整形按需加载）。纯函数、无 DOM，可 vitest 测。Latin-only 对话不触发任何按需资源。

import type { ContentBlock, Conversation, ListBlock } from '@/shared/conversation'

// CJK 标点、日文假名、Han（含扩展 A）、谚文、CJK 兼容。覆盖中日韩常见文本。
const CJK_RE = /[　-〿぀-ヿ㐀-䶿一-鿿가-힯豈-﫿]/
// 阿拉伯文 + 补充 + 扩展 A + presentation forms A/B。
const ARABIC_RE = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/

export function hasCJK(text: string): boolean {
  return CJK_RE.test(text)
}
export function hasArabic(text: string): boolean {
  return ARABIC_RE.test(text)
}

function listMatches(list: ListBlock, re: RegExp): boolean {
  return list.items.some((it) => re.test(it.text) || (it.sublist ? listMatches(it.sublist, re) : false))
}

function blockMatches(b: ContentBlock, re: RegExp): boolean {
  switch (b.type) {
    case 'paragraph':
    case 'heading':
      return re.test(b.text)
    case 'code':
      return re.test(b.code)
    case 'list':
      return listMatches(b, re)
    case 'table':
      return b.headers.some((h) => re.test(h)) || b.rows.some((r) => r.some((c) => re.test(c)))
    case 'quote':
    case 'thinking':
      return b.blocks.some((x) => blockMatches(x, re))
    case 'image':
      return re.test(b.alt)
    case 'svg':
      return re.test(b.alt ?? '') // 矢量图内文本不触发字体加载（光栅化/矢量嵌入自带字形）
    case 'math':
    case 'html':
      return false // LaTeX 多为拉丁；html 兜底罕见，不触发
  }
}

function conversationMatches(conv: Conversation, re: RegExp): boolean {
  if (re.test(conv.title) || (conv.preface ? re.test(conv.preface) : false)) return true
  return conv.messages.some((m) => m.content.some((b) => blockMatches(b, re)))
}

export function conversationHasCJK(conv: Conversation): boolean {
  return conversationMatches(conv, CJK_RE)
}
export function conversationHasArabic(conv: Conversation): boolean {
  return conversationMatches(conv, ARABIC_RE)
}

/** 对话是否含代码块（含 quote/thinking 内嵌的）→ PDF 决定是否按需下载等宽字体（JetBrains Mono）。 */
export function conversationHasCode(conv: Conversation): boolean {
  const walk = (blocks: ContentBlock[]): boolean =>
    blocks.some((b) =>
      b.type === 'code' ? true : (b.type === 'quote' || b.type === 'thinking') && walk(b.blocks),
    )
  return conv.messages.some((m) => walk(m.content))
}
