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

// ❌ 生成图（DALL·E/图片生成）的回合【没有 data-message-author-role 节点】（纯图回合，无文字）→
// 只选 role 节点会整段漏掉图（用户实测 PDF 无图、无占位）。imagegen 组件是独立 `<div id="image-…">`
// （在 role 节点之外，但同属一个 conversation-turn）→ 把它也作为「消息」选中，单独抽成 image 块。
const MESSAGE_SELECTOR = '[data-message-author-role], [id^="image-"]'
const IMAGE_NODE = '[id^="image-"]' // imagegen 容器

// 思考/推理块候选（M9，best-effort；推理模型 o1/o3/GPT-5 thinking + Deep Research）。
const THINKING_SEL = ['[data-testid*="reasoning"]', '[data-testid*="thinking"]', '[class*="reasoning"]', '[class*="thinking"]']

// imagegen 容器无 role 属性 → 归为 assistant（图片是助手生成的）。
const roleOf = (el: HTMLElement): Role =>
  el.matches(IMAGE_NODE) ? 'assistant' : toRole(el.getAttribute('data-message-author-role'))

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

// 用户上传图/附件：user 回合的图是节点内的 `<img>`（缩略图，src 多为同源 backend-api 或图床），
// 在文本之外的附件容器里 → 纯文本分支只取 .whitespace-pre-wrap 会漏掉。best-effort 扫节点内 `<img>`，
// 过滤掉头像/UI 小图标（极小尺寸 / data:svg）+ 同 src 去重，抽成 image 块置于文本前。
// ⚠ 无真实 fixture，按通用启发式（不绑脆弱类名）；真机验证为准。
function attachmentImages(node: HTMLElement): ContentBlock[] {
  const out: ContentBlock[] = []
  const seen = new Set<string>()
  for (const img of Array.from(node.querySelectorAll<HTMLImageElement>('img'))) {
    const src = img.getAttribute('src') ?? ''
    if (!/^(https?:|blob:)/i.test(src) || seen.has(src)) continue
    // 极小图标/头像（自然尺寸已知且 <40px）→ 跳过。jsdom 无布局（尺寸=0）→ 不误杀，保留待真机过滤。
    const w = img.naturalWidth || img.width || 0
    const h = img.naturalHeight || img.height || 0
    if (w && h && (w < 40 || h < 40)) continue
    seen.add(src)
    out.push({ type: 'image', src, alt: img.getAttribute('alt') ?? '' })
  }
  return out
}

function contentOf(node: HTMLElement): ContentBlock[] {
  // imagegen 容器：取其中的生成图（一容器一图）。
  if (node.matches(IMAGE_NODE)) {
    const img = node.querySelector<HTMLImageElement>('img')
    const src = img?.getAttribute('src') ?? ''
    return src ? [{ type: 'image', src, alt: img!.getAttribute('alt') ?? '' }] : []
  }

  // 助手：渲染后的 Markdown 容器（domToBlocks 已处理正文内的 img）
  const markdown = node.querySelector<HTMLElement>('.markdown')
  if (markdown) return domToBlocks(markdown)

  // 用户/纯文本：上传图（附件）置于文本前，再保留换行拆段落。
  const blocks: ContentBlock[] = attachmentImages(node)
  const plain = node.querySelector<HTMLElement>('.whitespace-pre-wrap') ?? node
  const text = (plain.innerText ?? plain.textContent ?? '').trim()
  if (text) {
    for (const t of text.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean)) {
      blocks.push({ type: 'paragraph', text: t })
    }
  }
  return blocks
}

export const chatgptAdapter: DOMAdapter = {
  platform: 'chatgpt',
  messageSelector: MESSAGE_SELECTOR,
  roleOf,

  canExtract(): boolean {
    return document.querySelector(MESSAGE_SELECTOR) !== null
  },

  async extract(opts) {
    const includeThinking = opts?.includeThinking ?? false
    const conv = await extractConversation(
      'chatgpt',
      {
        selector: MESSAGE_SELECTOR,
        roleOf,
        contentOf: (node, role) => {
          const answer = contentOf(node)
          // imagegen 节点无思考块；仅对带 .markdown 的助手文字消息抽思考。
          if (!includeThinking || role !== 'assistant' || node.matches(IMAGE_NODE)) return answer
          const t = extractThinking(node, { selectors: THINKING_SEL, excludeSelector: '.markdown' })
          return t ? [t, ...answer] : answer
        },
      },
      opts,
    )
    // 过滤空内容消息（`[id^="image-"]` 可能误命中无图的 UI 元素）。
    conv.messages = conv.messages.filter((m) => m.content.length > 0)
    return conv
  },
}
