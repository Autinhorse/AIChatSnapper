// 豆包 适配器（doubao.com，字节）。
// DOM 锚点（基于 2026-06-01 真实页面 HTML 核对）：
//   每条消息  `[data-message-id]`
//   角色      用户气泡含 `.whitespace-pre-wrap`（纯文本输入，右对齐）→ user；否则 assistant
//   助手正文  `[data-render-engine]`（渲染后的 Markdown 容器）
// ⚠️ 豆包的 KaTeX 只渲染 `.katex-html`（视觉），**无 annotation、无 katex-display** → DOM 里没有原文 LaTeX，
//    公式无法还原为 LaTeX（块公式会丢失/降级）。多数非公式对话不受影响。改版风险高 → M4 监控。

import type { ContentBlock, Role } from '@/shared/conversation'
import { domToBlocks } from '../dom-to-blocks'
import { extractConversation } from './shared'
import type { DOMAdapter } from './types'

const MESSAGE_SEL = '[data-message-id]'
const USER_TEXT = '.whitespace-pre-wrap'
const ASSIST_CONTENT = '[data-render-engine]'

// 用户消息含纯文本输入容器 .whitespace-pre-wrap；助手为渲染 Markdown。
const roleOf = (el: HTMLElement): Role => (el.querySelector(USER_TEXT) ? 'user' : 'assistant')

function userBlocks(el: HTMLElement): ContentBlock[] {
  const root = el.querySelector<HTMLElement>(USER_TEXT) ?? el
  const text = (root.innerText ?? root.textContent ?? '').trim()
  if (!text) return []
  return text
    .split(/\n{2,}/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t): ContentBlock => ({ type: 'paragraph', text: t }))
}

export const doubaoAdapter: DOMAdapter = {
  platform: 'doubao',
  messageSelector: MESSAGE_SEL,
  roleOf,

  canExtract(): boolean {
    return document.querySelector(MESSAGE_SEL) !== null
  },

  extract(opts) {
    return extractConversation(
      'doubao',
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
