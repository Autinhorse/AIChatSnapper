// ChatGPT 适配器。
// DOM 锚点（截至当前 chatgpt.com）：每条消息是带 `data-message-author-role`
// （user/assistant/system/tool）与 `data-message-id` 的元素；助手内容在后代 `.markdown`
// 容器中（已渲染的 Markdown HTML），用户内容多为 `.whitespace-pre-wrap` 纯文本。
// ⚠️ ChatGPT 用虚拟滚动：助手长消息滚出视口即被卸载（实测整段对话只有 1 条 assistant 挂载，
// 用户气泡全留）。故抽取靠共享引擎逐屏滚动挂载 + 按文档 Y 排序（见 shared.ts）。
// 上游改版是本类长期最大风险 → M4 自动化监控 + 失败上报。

import type { ContentBlock, Role } from '@/shared/conversation'
import { domToBlocks } from '../dom-to-blocks'
import { extractThinking } from '../thinking'
import { extractConversation } from './shared'
import type { DOMAdapter } from './types'

const MESSAGE_SELECTOR = '[data-message-author-role]'

// 思考/推理块候选（M9，best-effort；推理模型 o1/o3/GPT-5 thinking + Deep Research）。
const THINKING_SEL = ['[data-testid*="reasoning"]', '[data-testid*="thinking"]', '[class*="reasoning"]', '[class*="thinking"]']

const roleOf = (el: HTMLElement): Role => toRole(el.getAttribute('data-message-author-role'))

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

function contentOf(node: HTMLElement): ContentBlock[] {
  // 助手：渲染后的 Markdown 容器
  const markdown = node.querySelector<HTMLElement>('.markdown')
  const blocks: ContentBlock[] = markdown ? domToBlocks(markdown) : []

  // ❌ 生成图（DALL·E / 图片生成）在 .markdown 之外的 imagegen 组件里（<div id="image-…"
  //    class="…imagegen-image">），只抽 .markdown 会整张丢失（用户实测 PDF 无图）→ 单独补抓追加。
  node.querySelectorAll<HTMLImageElement>('img[alt^="Generated image" i], [id^="image-"] img').forEach((img) => {
    if (markdown?.contains(img)) return // 已在正文内则跳过（理论上不会）
    const src = img.getAttribute('src') ?? ''
    if (src && !blocks.some((b) => b.type === 'image' && b.src === src)) {
      blocks.push({ type: 'image', src, alt: img.getAttribute('alt') ?? '' })
    }
  })
  if (blocks.length) return blocks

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

export const chatgptAdapter: DOMAdapter = {
  platform: 'chatgpt',
  messageSelector: MESSAGE_SELECTOR,
  roleOf,

  canExtract(): boolean {
    return document.querySelector(MESSAGE_SELECTOR) !== null
  },

  extract(opts) {
    const includeThinking = opts?.includeThinking ?? false
    return extractConversation(
      'chatgpt',
      {
        selector: MESSAGE_SELECTOR,
        roleOf,
        contentOf: (node, role) => {
          const answer = contentOf(node)
          if (!includeThinking || role !== 'assistant') return answer
          const t = extractThinking(node, { selectors: THINKING_SEL, excludeSelector: '.markdown' })
          return t ? [t, ...answer] : answer
        },
      },
      opts,
    )
  },
}
