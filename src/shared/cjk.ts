// 判断对话是否含 CJK 字符——决定 PDF 是否需要按需加载中文字体（方案 A）。
// 纯函数、无 DOM，可 vitest 测。Latin-only 对话永不触发字体下载。

import type { ContentBlock, Conversation, ListBlock } from '@/shared/conversation'

// CJK 标点、日文假名、Han（含扩展 A）、谚文、CJK 兼容。覆盖中日韩常见文本。
const CJK_RE = /[　-〿぀-ヿ㐀-䶿一-鿿가-힯豈-﫿]/

export function hasCJK(text: string): boolean {
  return CJK_RE.test(text)
}

function listHasCJK(list: ListBlock): boolean {
  return list.items.some((it) => hasCJK(it.text) || (it.sublist ? listHasCJK(it.sublist) : false))
}

function blockHasCJK(b: ContentBlock): boolean {
  switch (b.type) {
    case 'paragraph':
    case 'heading':
      return hasCJK(b.text)
    case 'code':
      return hasCJK(b.code)
    case 'list':
      return listHasCJK(b)
    case 'table':
      return b.headers.some(hasCJK) || b.rows.some((r) => r.some(hasCJK))
    case 'quote':
    case 'thinking':
      return b.blocks.some(blockHasCJK)
    case 'image':
      return hasCJK(b.alt)
    case 'math':
    case 'html':
      return false // LaTeX 多为拉丁；html 兜底罕见，不触发
  }
}

export function conversationHasCJK(conv: Conversation): boolean {
  if (hasCJK(conv.title)) return true
  return conv.messages.some((m) => m.content.some(blockHasCJK))
}
