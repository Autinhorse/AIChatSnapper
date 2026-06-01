// Perplexity 适配器（perplexity.ai）。答案引擎：每个回合是「提问(query) → 答案(answer，带引用源)」。
// DOM 锚点（基于 2026-06-01 真实页面 HTML 核对）：
//   用户提问  `.group\/query`（Tailwind group 名）
//   助手答案  `.prose`（答案 Markdown 容器，含 KaTeX 公式 annotation；引用源为 data-pplx-citation 内联链接）
// 两者 DOM 顺序交替（q,a,q,a…）。用混合选择器 + roleOf 判别。
// ⚠️ Perplexity 类名多为 Tailwind 工具类/group 名，改版风险高 → M4 监控。

import { domToBlocks } from '../dom-to-blocks'
import { extractConversation } from './shared'
import type { DOMAdapter } from './types'
import type { Role } from '@/shared/conversation'

const USER_SEL = '.group\\/query'
const ASSIST_SEL = '.prose'
const MESSAGE_SEL = `${USER_SEL}, ${ASSIST_SEL}`

const roleOf = (el: HTMLElement): Role => (el.matches(USER_SEL) ? 'user' : 'assistant')

export const perplexityAdapter: DOMAdapter = {
  platform: 'perplexity',
  messageSelector: MESSAGE_SEL,
  roleOf,

  canExtract(): boolean {
    return document.querySelector(ASSIST_SEL) !== null
  },

  extract(opts) {
    return extractConversation(
      'perplexity',
      {
        selector: MESSAGE_SEL,
        roleOf,
        contentOf: (el) => domToBlocks(el),
      },
      opts,
    )
  },
}
