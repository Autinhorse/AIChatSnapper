// Claude 适配器（claude.ai）。
// DOM 锚点（best-effort，截至当前 claude.ai）：
//   用户消息  `[data-testid="user-message"]`
//   助手消息  `.font-claude-message`（助手回复正文容器，内为渲染后的 Markdown）
// 二者按文档序交替出现。助手正文用共享 walker 递归抽取（穿过包装层、跳过复制按钮等）。
// ⚠️ Claude 类名多为混淆/Tailwind，改版风险高 → M4 自动化监控 + 失败上报。

import type { DOMAdapter } from './types'
import { extractByTurns } from './shared'

const USER_SEL = '[data-testid="user-message"]'
const ASSISTANT_SEL = '.font-claude-message'
const MESSAGE_SEL = `${USER_SEL}, ${ASSISTANT_SEL}`

export const claudeAdapter: DOMAdapter = {
  platform: 'claude',

  canExtract(): boolean {
    return document.querySelector(MESSAGE_SEL) !== null
  },

  extract() {
    return extractByTurns('claude', {
      selector: MESSAGE_SEL,
      roleOf: (el) => (el.matches(USER_SEL) ? 'user' : 'assistant'),
    })
  },
}
