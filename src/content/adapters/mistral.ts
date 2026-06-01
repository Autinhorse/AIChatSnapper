// Mistral Le Chat 适配器（chat.mistral.ai）。
// DOM 锚点（基于 2026-06-01 真实页面 HTML 核对）：
//   每条消息  `[data-message-author-role]`（user/assistant，与 ChatGPT 同款约定）
//   助手正文  `[class*="markdown"]`（渲染后 Markdown；KaTeX 带 annotation + katex-display → 公式完整）
//   用户文本  `.whitespace-pre-wrap`（旁边有时间戳兄弟元素 → 从此容器抽取排除时间戳）
// ⚠️ 类名含哈希，改版风险高 → M4 监控。

import type { ContentBlock, Role } from '@/shared/conversation'
import { domToBlocks } from '../dom-to-blocks'
import { extractConversation } from './shared'
import type { DOMAdapter } from './types'

const MESSAGE_SEL = '[data-message-author-role]'
const ASSIST_CONTENT = '[class*="markdown"]'
const USER_CONTENT = '.whitespace-pre-wrap'

function toRole(attr: string | null): Role {
  switch (attr) {
    case 'user':
      return 'user'
    case 'assistant':
      return 'assistant'
    case 'system':
      return 'system'
    default:
      return 'tool'
  }
}
const roleOf = (el: HTMLElement): Role => toRole(el.getAttribute('data-message-author-role'))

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

export const mistralAdapter: DOMAdapter = {
  platform: 'mistral',
  messageSelector: MESSAGE_SEL,
  roleOf,

  canExtract(): boolean {
    return document.querySelector(MESSAGE_SEL) !== null
  },

  extract(opts) {
    return extractConversation(
      'mistral',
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
