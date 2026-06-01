// 通义千问 适配器（tongyi.com / chat.qwen.ai，阿里）。
// DOM 锚点（基于 2026-06-01 真实页面 HTML 核对）：
//   用户提问  `[class*="message-select-wrapper-question"]`（正文在 `[class*="question-text-card"]`）
//   助手答案  `[class*="message-select-wrapper-answer"]`（正文在 `[class*="markdown-pc-special-class"]`，
//             KaTeX 带 annotation 原文 LaTeX）
// 两者 DOM 顺序交替，混合选择器 + roleOf 判别（哈希后缀类用属性子串选择器匹配）。
// ⚠️ 类名带哈希后缀（CSS Modules），改版风险高 → M4 监控。

import type { ContentBlock, Role } from '@/shared/conversation'
import { domToBlocks } from '../dom-to-blocks'
import { extractConversation } from './shared'
import type { DOMAdapter } from './types'

const USER_SEL = '[class*="message-select-wrapper-question"]'
const ASSIST_SEL = '[class*="message-select-wrapper-answer"]'
const MESSAGE_SEL = `${USER_SEL}, ${ASSIST_SEL}`
const USER_CONTENT = '[class*="question-text-card"]'
const ASSIST_CONTENT = '[class*="markdown-pc-special-class"]'

const roleOf = (el: HTMLElement): Role => (el.matches(USER_SEL) ? 'user' : 'assistant')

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

export const qwenAdapter: DOMAdapter = {
  platform: 'qwen',
  messageSelector: MESSAGE_SEL,
  roleOf,

  canExtract(): boolean {
    return document.querySelector(ASSIST_SEL) !== null
  },

  extract(opts) {
    return extractConversation(
      'qwen',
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
