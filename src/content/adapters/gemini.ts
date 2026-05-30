// Gemini 适配器（gemini.google.com）。
// DOM 锚点（best-effort，截至当前 Gemini，Angular 自定义元素）：
//   用户消息  `<user-query>`（正文在 `.query-text` / `.user-query-bubble*`）
//   模型回复  `<model-response>`（正文在 `.markdown` 容器，渲染后的 Markdown）
// 助手内容根优先取 `.markdown`，取不到退回节点本身让 walker 递归。
// ⚠️ Angular 结构改版风险高 → M4 自动化监控 + 失败上报。

import type { Role } from '@/shared/conversation'
import { domToBlocks } from '../dom-to-blocks'
import { extractThinking } from '../thinking'
import { extractConversation } from './shared'
import type { DOMAdapter } from './types'

const USER_SEL = 'user-query'
const MODEL_SEL = 'model-response'
const MESSAGE_SEL = `${USER_SEL}, ${MODEL_SEL}`

// 思考块候选（M9，best-effort；Gemini 2.x thinking 的 model-thoughts / Angular 自定义元素）。
const THINKING_SEL = ['model-thoughts', '[class*="thinking"]', '[class*="thought"]', '[class*="reasoning"]']

const roleOf = (el: HTMLElement): Role => (el.tagName.toLowerCase() === USER_SEL ? 'user' : 'assistant')

export const geminiAdapter: DOMAdapter = {
  platform: 'gemini',
  messageSelector: MESSAGE_SEL,
  roleOf,

  canExtract(): boolean {
    return document.querySelector(MESSAGE_SEL) !== null
  },

  extract(opts) {
    const includeThinking = opts?.includeThinking ?? false
    return extractConversation('gemini', {
      selector: MESSAGE_SEL,
      roleOf,
      contentOf: (el, role) => {
        const root =
          role === 'user'
            ? (el.querySelector<HTMLElement>('.query-text, .user-query-bubble-with-background') ?? el)
            : (el.querySelector<HTMLElement>('.markdown') ?? el)
        const answer = domToBlocks(root)
        if (!includeThinking || role !== 'assistant') return answer
        const t = extractThinking(el, { selectors: THINKING_SEL, excludeSelector: '.markdown' })
        return t ? [t, ...answer] : answer
      },
    }, opts)
  },
}
