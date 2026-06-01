// Grok 适配器（grok.com）。
// DOM 锚点（基于 2026-06-01 真实页面 HTML 核对）：
//   每条消息  `.message-bubble`
//   角色      用户气泡带 `bg-surface-l1` 背景类 → user；否则 assistant（user/assistant 正文都在同名容器，
//             不能靠正文容器判角色，要靠这个背景类）
//   正文      `.response-content-markdown`（user/assistant 都在此；KaTeX 公式带 annotation 原文 LaTeX）
//   思考      `.thinking-container`（助手的「Thought for Xs」推理，在 .response-content-markdown 之外）
//             → 从正文容器抽取天然排除思考；M9 includeThinking 时单独抽回。
// ⚠️ Grok 类名多为 Tailwind 工具类，改版风险高 → M4 监控。

import { domToBlocks } from '../dom-to-blocks'
import { extractThinking } from '../thinking'
import { extractConversation } from './shared'
import type { DOMAdapter } from './types'
import type { Role } from '@/shared/conversation'

const MESSAGE_SEL = '.message-bubble'
const CONTENT = '.response-content-markdown'
const THINKING_SEL = ['.thinking-container', '[class*="thinking"]', '[class*="reasoning"]']

// 用户气泡带背景类 bg-surface-l1；助手气泡为全宽无背景。不靠正文容器（两者同名）。
const roleOf = (el: HTMLElement): Role => (el.classList.contains('bg-surface-l1') ? 'user' : 'assistant')

export const grokAdapter: DOMAdapter = {
  platform: 'grok',
  messageSelector: MESSAGE_SEL,
  roleOf,

  canExtract(): boolean {
    return document.querySelector(MESSAGE_SEL) !== null
  },

  extract(opts) {
    const includeThinking = opts?.includeThinking ?? false
    return extractConversation(
      'grok',
      {
        selector: MESSAGE_SEL,
        roleOf,
        contentOf: (el, role) => {
          const root = el.querySelector<HTMLElement>(CONTENT) ?? el
          const answer = domToBlocks(root)
          if (!includeThinking || role !== 'assistant') return answer
          const t = extractThinking(el, { selectors: THINKING_SEL, excludeSelector: CONTENT })
          return t ? [t, ...answer] : answer
        },
      },
      opts,
    )
  },
}
