// Claude 适配器（claude.ai）。
// DOM 锚点（基于 2026-05-29 真实页面 HTML 核对）：
//   用户消息  `[data-testid="user-message"]`
//   助手消息  `.font-claude-response`（助手回复整体容器；正文在内层 `.standard-markdown` 网格）
// 二者按文档序交替出现。助手正文用共享 walker 递归抽取（穿过 .standard-markdown 包装层、
// 跳过复制按钮/图标，代码块语言标签由「pre 包裹」识别一并丢弃）。
// ⚠️ Claude 类名多为混淆/Tailwind（旧的 .font-claude-message 已失效），改版风险高 → M4 监控。

import { domToBlocks } from '../dom-to-blocks'
import { extractConversation } from './shared'
import type { DOMAdapter } from './types'

const USER_SEL = '[data-testid="user-message"]'
const ASSISTANT_SEL = '.font-claude-response'
const MESSAGE_SEL = `${USER_SEL}, ${ASSISTANT_SEL}`

export const claudeAdapter: DOMAdapter = {
  platform: 'claude',

  canExtract(): boolean {
    return document.querySelector(MESSAGE_SEL) !== null
  },

  extract() {
    return extractConversation('claude', {
      selector: MESSAGE_SEL,
      roleOf: (el) => (el.matches(USER_SEL) ? 'user' : 'assistant'),
      contentOf: (el) => domToBlocks(el),
    })
  },
}
