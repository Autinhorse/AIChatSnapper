// DeepSeek 适配器（chat.deepseek.com）。
// DOM 锚点（基于 2026-06-01 真实页面 HTML 核对）：
//   每条消息  `.ds-message`
//   助手正文  `.ds-assistant-message-main-content`（即 `.ds-markdown`；含 KaTeX annotation 原文 LaTeX）
//   用户文本  `.fbb737a4`（哈希类，脆弱）——靠「消息内是否含助手正文容器」判角色，不靠哈希类。
// 助手用共享 walker 抽取（代码块 md-code-block 含 <pre>、块公式 katex-display）；用户为纯文本按空行分段。
// ⚠️ DeepSeek 类名多为哈希，改版风险高 → M4 监控。

import type { ContentBlock, Role } from '@/shared/conversation'
import { domToBlocks } from '../dom-to-blocks'
import { extractThinking } from '../thinking'
import { extractConversation } from './shared'
import type { DOMAdapter } from './types'

const MESSAGE_SEL = '.ds-message'
const ASSISTANT_CONTENT = '.ds-assistant-message-main-content'
const USER_CONTENT = '.fbb737a4'
// 思考块候选（M9，best-effort；DeepSeek-R1 推理）。
const THINKING_SEL = ['.ds-think-content', '[class*="think"]', '[class*="reasoning"]']

// 助手消息含「助手正文容器」；否则为用户消息（不依赖脆弱哈希类区分）。
const roleOf = (el: HTMLElement): Role => (el.querySelector(ASSISTANT_CONTENT) ? 'assistant' : 'user')

function userBlocks(el: HTMLElement): ContentBlock[] {
  const root = el.querySelector<HTMLElement>(USER_CONTENT) ?? el
  const text = (root.innerText ?? root.textContent ?? '').trim()
  if (!text) return []
  // 用户为纯文本（DeepSeek 不渲染用户 Markdown）→ 按空行分段，同 ChatGPT 用户处理。
  return text
    .split(/\n{2,}/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t): ContentBlock => ({ type: 'paragraph', text: t }))
}

export const deepseekAdapter: DOMAdapter = {
  platform: 'deepseek',
  messageSelector: MESSAGE_SEL,
  roleOf,

  canExtract(): boolean {
    return document.querySelector(MESSAGE_SEL) !== null
  },

  extract(opts) {
    const includeThinking = opts?.includeThinking ?? false
    return extractConversation(
      'deepseek',
      {
        selector: MESSAGE_SEL,
        roleOf,
        contentOf: (el, role) => {
          if (role === 'user') return userBlocks(el)
          const md = el.querySelector<HTMLElement>(ASSISTANT_CONTENT)
          const answer = md ? domToBlocks(md) : domToBlocks(el)
          if (!includeThinking) return answer
          const t = extractThinking(el, { selectors: THINKING_SEL, excludeSelector: ASSISTANT_CONTENT })
          return t ? [t, ...answer] : answer
        },
      },
      opts,
    )
  },
}
