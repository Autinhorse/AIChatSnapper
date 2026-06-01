// 适配器共享层。三平台抽取同构：「混合选择器选出消息节点 → 逐个判角色 + 抽内容」。
// 各 Adapter 只提供 selector / roleOf / contentOf（+ 可选 scrollContainer）。
//
// 关键：ChatGPT 等用虚拟滚动，离屏消息会被卸载，一次性 querySelectorAll 只能拿到可见窗口。
// 故抽取是【异步】的：逐屏滚动对话容器、边滚边按 message key 去重收集，最后按文档 Y 排序组装。
// 静态页面 / jsdom（无布局、scrollHeight=0）下退化为「一遍采集」，对完整挂载的页面同样正确。

import type { Conversation, ContentBlock, Message, Platform, Role } from '@/shared/conversation'
import { SCHEMA_VERSION } from '@/shared/conversation'
import type { ExtractOptions } from './types'

export interface ExtractSpec {
  /** 选中所有消息节点（user/assistant 混合）。 */
  selector: string
  /** 判定某消息节点的角色。 */
  roleOf: (el: HTMLElement) => Role
  /** 抽取单条消息的内容块。 */
  contentOf: (el: HTMLElement, role: Role) => ContentBlock[]
  /** 指定滚动容器；默认自动探测消息的可滚动祖先。 */
  scrollContainer?: () => HTMLElement | null
}

const SCROLL_DELAY_MS = 150
const MAX_SCROLL_STEPS = 400

const tick = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

export async function extractConversation(
  platform: Platform,
  spec: ExtractSpec,
  opts: ExtractOptions = {},
): Promise<Conversation> {
  const container =
    spec.scrollContainer?.() ??
    findScrollParent(document.querySelector(spec.selector)) ??
    document.scrollingElement ??
    document.documentElement

  // key → { 消息, 文档 Y(首次采集时记录，用于排序) }
  const collected = new Map<string, { msg: Message; y: number }>()
  let fallbackId = 0

  const collect = (): void => {
    document.querySelectorAll<HTMLElement>(spec.selector).forEach((node) => {
      const role = spec.roleOf(node)
      const key = messageKey(node, role)
      if (collected.has(key)) return
      const rect = node.getBoundingClientRect()
      const y = rect.top + (container?.scrollTop ?? 0)
      collected.set(key, {
        y,
        msg: {
          id: node.getAttribute('data-message-id') || node.id || `msg-${fallbackId++}`,
          role,
          content: spec.contentOf(node, role),
        },
      })
    })
  }

  if (container) {
    container.scrollTop = 0
    await tick(SCROLL_DELAY_MS)
    let last = -1
    for (let step = 0; step < MAX_SCROLL_STEPS; step++) {
      collect()
      const atBottom = container.scrollTop + container.clientHeight >= container.scrollHeight - 4
      if (atBottom) break
      container.scrollTop = Math.min(container.scrollTop + Math.max(1, container.clientHeight) * 0.8, container.scrollHeight)
      if (container.scrollTop <= last) break // 没有滚动进展（到底或不可滚）
      last = container.scrollTop
      await tick(SCROLL_DELAY_MS)
    }
  }
  collect() // 末尾再扫一遍

  // 选择性导出（M7）：按 messageKey 过滤；省略 keep = 全导出。在排序前过滤，离屏消息同样受控。
  let entries = Array.from(collected.entries())
  if (opts.keep) entries = entries.filter(([key]) => opts.keep!(key))
  const messages: Message[] = entries
    .map(([, c]) => c)
    .sort((a, b) => a.y - b.y)
    .map((c) => c.msg)

  return {
    schemaVersion: SCHEMA_VERSION,
    platform,
    title: resolveTitle(document.title, platform, messages),
    url: location.href,
    capturedAt: new Date().toISOString(),
    messages,
  }
}

// 标题为空 / 通用占位（新对话、Untitled、ChatGPT…）时，回退用首条用户消息。
const GENERIC_TITLE = /^(新对话|无标题|untitled|new chat|chatgpt|claude|gemini|千问|通义)/i
function resolveTitle(rawDocTitle: string, platform: Platform, messages: Message[]): string {
  const title = cleanTitle(rawDocTitle, platform)
  if (title && !GENERIC_TITLE.test(title)) return title
  const firstUser = messages.find((m) => m.role === 'user')
  const text = firstUser?.content
    .map((b) => ('text' in b ? b.text : ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
  return text ? text.slice(0, 50) : title || `${platform} 对话`
}

/**
 * 去重 / 选择对齐 key：优先稳定 ID；缺失时用「角色+长度+文本前缀」内容指纹（够稳，极少误合并）。
 * 选择性导出 UI（selection.ts）对同一消息元素调用本函数得到同一 key，与抽取期对齐。
 */
export function messageKey(el: HTMLElement, role: Role): string {
  const id = el.getAttribute('data-message-id') || el.id
  if (id) return id
  const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim()
  return `${role}:${text.length}:${text.slice(0, 60)}`
}

/** 向上找可滚动祖先（overflow-y auto/scroll 且内容溢出）。jsdom 无布局时返回 null。 */
function findScrollParent(el: Element | null): HTMLElement | null {
  let node = el?.parentElement ?? null
  while (node) {
    let overflowY = ''
    try {
      overflowY = getComputedStyle(node).overflowY
    } catch {
      /* jsdom 等无 getComputedStyle 时忽略 */
    }
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight + 4) {
      return node
    }
    node = node.parentElement
  }
  return null
}

const TITLE_SUFFIX: Record<Platform, RegExp> = {
  chatgpt: /\s*[-–|]\s*ChatGPT\s*$/i,
  claude: /\s*[-–|]\s*Claude(\.ai)?\s*$/i,
  gemini: /\s*[-–|]\s*(Google\s*)?Gemini\s*$/i,
  deepseek: /\s*[-–|]\s*DeepSeek\s*$/i,
  grok: /\s*[-–|]\s*Grok\s*$/i,
  perplexity: /\s*[-–|]\s*Perplexity\s*$/i,
  doubao: /\s*[-–|]\s*豆包\s*$/i,
  kimi: /\s*[-–|]\s*Kimi\s*$/i,
  mistral: /\s*[-–|]\s*(Le Chat|Mistral)\s*$/i,
  qwen: /\s*[-–|]\s*(千问.*|通义.*|Qwen)\s*$/i,
}

/** 去掉页面标题里的站点后缀，得到对话标题。 */
export function cleanTitle(raw: string, platform: Platform): string {
  return raw.replace(TITLE_SUFFIX[platform], '').trim() || raw.trim() || `${platform} 对话`
}
