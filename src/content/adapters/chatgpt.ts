// ChatGPT 适配器。
// DOM 锚点（截至当前 chatgpt.com）：每条消息是带 `data-message-author-role`
// （user/assistant/system/tool）与 `data-message-id` 的元素；助手内容在后代 `.markdown`
// 容器中（已渲染的 Markdown HTML），用户内容多为 `.whitespace-pre-wrap` 纯文本。
// 上游改版导致锚点失效是本类长期最大风险 → M4 接入自动化监控与失败上报。

import type { Conversation, ContentBlock, Message, Role } from '@/shared/conversation'
import { SCHEMA_VERSION } from '@/shared/conversation'
import { domToBlocks } from '../dom-to-blocks'
import type { DOMAdapter } from './types'

const MESSAGE_SELECTOR = '[data-message-author-role]'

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

function extractMessageContent(node: HTMLElement): ContentBlock[] {
  // 助手：渲染后的 Markdown 容器
  const markdown = node.querySelector<HTMLElement>('.markdown')
  if (markdown) return domToBlocks(markdown)

  // 用户/纯文本：保留换行拆成段落
  const plain = node.querySelector<HTMLElement>('.whitespace-pre-wrap') ?? node
  const text = (plain.innerText ?? plain.textContent ?? '').trim()
  if (!text) return []
  return text
    .split(/\n{2,}/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t): ContentBlock => ({ type: 'paragraph', text: t }))
}

function cleanTitle(raw: string): string {
  // document.title 在 chatgpt 上通常就是对话标题；去掉可能的站点后缀。
  return raw.replace(/\s*[-–|]\s*ChatGPT\s*$/i, '').trim() || raw.trim() || 'ChatGPT 对话'
}

export const chatgptAdapter: DOMAdapter = {
  platform: 'chatgpt',

  canExtract(): boolean {
    return document.querySelector(MESSAGE_SELECTOR) !== null
  },

  extract(): Conversation {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>(MESSAGE_SELECTOR))
    const messages: Message[] = nodes.map((node, i) => ({
      id: node.getAttribute('data-message-id') ?? `msg-${i}`,
      role: toRole(node.getAttribute('data-message-author-role')),
      content: extractMessageContent(node),
    }))

    return {
      schemaVersion: SCHEMA_VERSION,
      platform: 'chatgpt',
      title: cleanTitle(document.title),
      url: location.href,
      capturedAt: new Date().toISOString(),
      messages,
    }
  },
}
