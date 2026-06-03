// Mistral Le Chat 适配器（chat.mistral.ai）。
// DOM 锚点（基于 2026-06-01 真实页面 HTML 核对）：
//   每条消息  `[data-message-author-role]`（user/assistant，与 ChatGPT 同款约定）
//   助手正文  `[class*="markdown"]`（渲染后 Markdown；KaTeX 带 annotation + katex-display → 公式完整）
//   用户文本  `.whitespace-pre-wrap`（旁边有时间戳兄弟元素 → 从此容器抽取排除时间戳）
// ⚠️ 类名含哈希，改版风险高 → M4 监控。
// ❌❌ 一条助手回复可能被拆成【多个 markdown-container-style 段】（如「引言文字」一段、「表格/数据」另一段，
//    各自独立 wrapper）→ querySelector 单数只取首段、丢掉表格及之后全部内容（用户实测 GDP 对比表后信息全失）。
//    故须【全取所有顶层 markdown 段并拼接】（同 Claude 的 .standard-markdown 多段处理）。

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
          // 全取所有顶层 markdown 段（过滤嵌套），按文档序拼接；找不到则退回整条消息抽取（绝不丢内容）。
          const mds = Array.from(el.querySelectorAll<HTMLElement>(ASSIST_CONTENT)).filter(
            (m) => !m.parentElement?.closest(ASSIST_CONTENT),
          )
          return mds.length ? mds.flatMap((m) => domToBlocks(m)) : domToBlocks(el)
        },
      },
      opts,
    )
  },
}
