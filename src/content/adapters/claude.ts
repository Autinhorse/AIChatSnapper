// Claude 适配器（claude.ai）。
// DOM 锚点（基于 2026-05-29 真实页面 HTML 核对）：
//   用户消息  `[data-testid="user-message"]`
//   助手消息  `.font-claude-response`（助手回复整体容器；正文在内层 `.standard-markdown` 网格）
// 二者按文档序交替出现。助手正文用共享 walker 递归抽取（穿过 .standard-markdown 包装层、
// 跳过复制按钮/图标，代码块语言标签由「pre 包裹」识别一并丢弃）。
// ⚠️ Claude 类名多为混淆/Tailwind（旧的 .font-claude-message 已失效），改版风险高 → M4 监控。

import type { ContentBlock, Role } from '@/shared/conversation'
import { domToBlocks } from '../dom-to-blocks'
import { extractThinking } from '../thinking'
import { extractConversation } from './shared'
import type { DOMAdapter } from './types'

const USER_SEL = '[data-testid="user-message"]'
const ASSISTANT_SEL = '.font-claude-response'
const MESSAGE_SEL = `${USER_SEL}, ${ASSISTANT_SEL}`

// 思考块候选（M9，best-effort）：Claude 的思考态在 `.standard-markdown` 之外。
const THINKING_SEL = ['[data-testid*="thinking"]', '[class*="thinking"]', '[class*="reasoning"]']

const roleOf = (el: HTMLElement): Role => (el.matches(USER_SEL) ? 'user' : 'assistant')

export const claudeAdapter: DOMAdapter = {
  platform: 'claude',
  messageSelector: MESSAGE_SEL,
  roleOf,

  canExtract(): boolean {
    return document.querySelector(MESSAGE_SEL) !== null
  },

  extract(opts) {
    const includeThinking = opts?.includeThinking ?? false
    return extractConversation('claude', {
      selector: MESSAGE_SEL,
      roleOf,
      contentOf: (el, role) => {
        if (role === 'user') return domToBlocks(el)
        // 助手：真正的回答正文都在 `.standard-markdown` 容器里；「思考过程」摘要与工具调用块都在其外。
        // 思考态只是生成时的中间过程、最终结果页折叠不显示 → 只从 `.standard-markdown` 抽取即可干净排除，
        // 不依赖脆弱的折叠类名（grid-rows-[0fr] 仅折叠态有，展开态是 grid-rows-[auto_auto] 的 row-start-1）。
        // 一条回复可能有多个 `.standard-markdown`（被工具块分段）→ 全取并按文档序拼接；
        // 找不到（异常/改版）则退回整体抽取，绝不丢内容。
        const bodies = Array.from(el.querySelectorAll<HTMLElement>('.standard-markdown')).filter(
          (b) => !b.parentElement?.closest('.standard-markdown'),
        )
        if (bodies.length === 0) return domToBlocks(el) // 异常兜底：整体抽取（含思考，不再单列）
        const answer: ContentBlock[] = []
        bodies.forEach((b) => answer.push(...domToBlocks(b)))
        // M9：可选把思考过程作为独立块置于答案之前。
        if (!includeThinking) return answer
        const t = extractThinking(el, { selectors: THINKING_SEL, excludeSelector: '.standard-markdown' })
        return t ? [t, ...answer] : answer
      },
    }, opts)
  },
}
