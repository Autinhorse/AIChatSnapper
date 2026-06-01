// Kimi 适配器（kimi.com / kimi.moonshot.cn，月之暗面）。
// DOM 锚点（基于 2026-06-01 真实页面 HTML 核对）：
//   每条消息  `.segment-container`
//   角色      用户含 `.user-content`（纯文本输入）→ user；否则 assistant（助手含 `.markdown`）
//   助手正文  `.markdown`（渲染后的 Markdown；代码块 .segment-code 含 <pre>，语言在 .segment-code-lang）
// ⚠️ Kimi 的 KaTeX 同豆包：只渲 `.katex-html` 视觉，无 annotation/无 katex-display → DOM 无 LaTeX 源，
//    公式无法还原（复杂分式/根号导出会错乱）；非公式内容正常。改版风险高 → M4 监控。

import type { ContentBlock, Role } from '@/shared/conversation'
import { domToBlocks } from '../dom-to-blocks'
import { extractConversation } from './shared'
import type { DOMAdapter } from './types'

const MESSAGE_SEL = '.segment-container'
const USER_CONTENT = '.user-content'
const ASSIST_CONTENT = '.markdown'

const roleOf = (el: HTMLElement): Role => (el.querySelector(USER_CONTENT) ? 'user' : 'assistant')

function userBlocks(el: HTMLElement): ContentBlock[] {
  const root = el.querySelector<HTMLElement>(USER_CONTENT) ?? el
  const text = (root.innerText ?? root.textContent ?? '').trim()
  if (!text) return []
  return text
    .split(/\n{2,}/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t): ContentBlock => ({ type: 'paragraph', text: t }))
}

export const kimiAdapter: DOMAdapter = {
  platform: 'kimi',
  messageSelector: MESSAGE_SEL,
  roleOf,

  canExtract(): boolean {
    return document.querySelector(MESSAGE_SEL) !== null
  },

  extract(opts) {
    return extractConversation(
      'kimi',
      {
        selector: MESSAGE_SEL,
        roleOf,
        contentOf: (el, role) => {
          if (role === 'user') return userBlocks(el)
          const md = el.querySelector<HTMLElement>(ASSIST_CONTENT)
          return domToBlocks(md ?? el)
        },
      },
      opts,
    )
  },
}
