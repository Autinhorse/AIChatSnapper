// 适配器共享层。三平台抽取同构：「混合选择器选出消息节点 → 逐个判角色 + 抽内容」。
// 各 Adapter 只提供 selector / roleOf / contentOf（+ 可选 scrollContainer）。
//
// 关键：ChatGPT 等用虚拟滚动，离屏消息会被卸载，一次性 querySelectorAll 只能拿到可见窗口。
// 故抽取是【异步】的：逐屏滚动对话容器、边滚边按 message key 去重收集，最后按文档 Y 排序组装。
// 静态页面 / jsdom（无布局、scrollHeight=0）下退化为「一遍采集」，对完整挂载的页面同样正确。

import type { Conversation, ContentBlock, Message, Platform, Role } from '@/shared/conversation'
import { SCHEMA_VERSION } from '@/shared/conversation'
import { domToBlocks } from '../dom-to-blocks'
import type { ExtractOptions } from './types'

/**
 * 抽正文块：全取所有【顶层】匹配容器（过滤嵌套）按文档序拼接 → domToBlocks。
 * ❌❌ 为什么不能 querySelector 单数：一条助手回复常被平台【拆成多个内容容器】（Claude 多 `.standard-markdown`、
 *    Mistral 多 `markdown-container-style`，被工具块/表格/图表分段）。`el.querySelector(sel)` 只取首个 →
 *    丢掉其余全部内容（用户实测 Mistral「GDP 表后信息全失」）。故各 Adapter 抽正文统一用本函数全取拼接。
 * 零匹配 → 退回整体 `domToBlocks(el)`（绝不丢内容）；只有一个容器时与单数行为等价（安全无回退风险）。
 * @param excludeSelector 可选：抽取前剥掉容器内匹配该选择器的【平台 UI 噪音】（如千问图片悬浮操作菜单
 *   `[class*="popMenuItem"]` 的「添加到对话/下载」）。克隆子树后删除，**不改动 live 页面**（图片字节取用
 *   走 live document 的 `findLoadedImg`，克隆只影响本次内容抽取、img 的 src 字符串保留不受影响）。
 */
export function bodyBlocks(el: HTMLElement, selector: string, excludeSelector?: string): ContentBlock[] {
  const bodies = Array.from(el.querySelectorAll<HTMLElement>(selector)).filter(
    (b) => !b.parentElement?.closest(selector),
  )
  const targets = bodies.length ? bodies : [el]
  return targets.flatMap((b) => {
    if (!excludeSelector) return domToBlocks(b)
    const clone = b.cloneNode(true) as HTMLElement
    clone.querySelectorAll(excludeSelector).forEach((n) => n.remove())
    return domToBlocks(clone)
  })
}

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
// 懒加载图补全（真机定位，V0.19.7）：平台的生成图 <img> 是【异步加载、加载完才进 DOM、之后常驻不卸载】
// （Grok 生成图好几 MB，网络慢；与滚动位置无关——真机实测顶部/中部/底部 <img> 数恒定）。坑在于：抽取的几遍
// collect 都跑在【图加载完之前】（首遍在顶部一次就扫到全部 bubble、此刻图块还没进 DOM → 采成「没图版」；
// collect(false) 之后不更新该条），抽取结束时图齐了却没有「最后再采一遍」→ 永远 0 图（真机 `DOM<img> 消息内=8
// 但 图片块=0`）。修法：①重滚 1 遍触发各 bubble 的 intersection/懒加载；②之后【轮询等 <img> 数稳定】，每轮
// collect(true) 把新就绪的图补进（图常驻 → 采到即永久保留）。图一旦稳定即提前结束，故无图/暖页面几乎不等待。
// jsdom（无布局、scrollHeight=0）首遍即采全、不重滚不轮询（免拖垮单测）。
const RESCAN_ROUNDS = 1
const IMG_SETTLE_MS = 400
const IMG_SETTLE_MAX_ROUNDS = 20 // 最多 ~8s 等慢加载的生成图；稳定 2 轮即提前退出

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

  const imageCount = (blocks: ContentBlock[]): number => blocks.filter((b) => b.type === 'image').length

  // update=false：首次采集（按 key 去重，记录文档 Y 用于排序）。
  // update=true：对已采集且仍挂载的节点重抽内容——若新内容【更全】（块更多，或图更多）则替换。用于补全首次
  //   采集时尚未就绪的内容（懒加载图、末尾流式渲染）。只增不减，避免覆盖虚拟滚动已卸载成空的节点。
  const collect = (update = false): void => {
    document.querySelectorAll<HTMLElement>(spec.selector).forEach((node) => {
      const role = spec.roleOf(node)
      const key = messageKey(node, role)
      const existing = collected.get(key)
      if (existing) {
        if (update) {
          const fresh = spec.contentOf(node, role)
          // 懒加载图常是「文本块数不变、只多了 image」→ 单看总长度会漏，故也比较 image 数。
          if (fresh.length > existing.msg.content.length || imageCount(fresh) > imageCount(existing.msg.content)) {
            existing.msg.content = fresh
          }
        }
        return
      }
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

  // 是否真实可滚动（jsdom 无布局、scrollHeight=0 → 否，退化为原地一遍采集）。
  const canScroll = (): boolean => !!container && container.scrollHeight > container.clientHeight + 4

  // 完整滚一遍并逐步采集。update=false：首遍建条目 + 记 Y 排序；update=true：重滚补全懒加载图。
  const scrollPass = async (update: boolean): Promise<void> => {
    if (!canScroll()) {
      collect(update)
      return
    }
    container!.scrollTop = 0
    await tick(SCROLL_DELAY_MS)
    let last = -1
    for (let step = 0; step < MAX_SCROLL_STEPS; step++) {
      collect(update)
      const atBottom = container!.scrollTop + container!.clientHeight >= container!.scrollHeight - 4
      if (atBottom) break
      container!.scrollTop = Math.min(container!.scrollTop + Math.max(1, container!.clientHeight) * 0.8, container!.scrollHeight)
      if (container!.scrollTop <= last) break // 没有滚动进展（到底或不可滚）
      last = container!.scrollTop
      await tick(SCROLL_DELAY_MS)
    }
  }

  await scrollPass(false) // 首遍全量采集
  // 重滚触发各 bubble 的 intersection / 懒加载，并采集已就绪的（只增不减）。仅真实可滚动页面执行。
  for (let i = 0; canScroll() && i < RESCAN_ROUNDS; i++) {
    await scrollPass(true)
  }
  // 轮询等异步图就绪：生成图加载完才进 DOM（可能晚于上面的滚动）。每轮 collect(true) 补进新就绪的图，
  // 直到 DOM 内 <img> 数稳定（连续 2 轮不变）或超时。图常驻不卸载 → 采到即永久保留。仅真实可滚动页面执行。
  if (canScroll()) {
    let prevImg = -1
    let stable = 0
    for (let i = 0; i < IMG_SETTLE_MAX_ROUNDS; i++) {
      collect(true)
      const n = document.querySelectorAll('img').length
      if (n === prevImg) {
        if (++stable >= 2) break
      } else {
        stable = 0
      }
      prevImg = n
      await tick(IMG_SETTLE_MS)
    }
    collect(true) // 最后再采一遍，吃进最后一轮 tick 期间刚就绪的图
  }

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

// 无稳定 ID 的消息元素：给每个元素附一个唯一标记（WeakMap，不污染 DOM），保证内容指纹相同的不同消息不碰撞。
// ❌❌ 重大坑：Gemini 图片生成回合的 model-response 【无 data-message-id/id】，可见文本都是 sr-only 的
//    「Gemini said」(len=11) → 内容指纹 `assistant:11:Gemini said` 对【所有 8 个图回合完全相同】→ 去重 Map
//    全塌成 1 条 → 只导出 1 张图（用户实测）。真正的区别在图片本身，文本指纹无力。故按【元素身份】兜底唯一化。
const keyMarks = new WeakMap<Element, string>()
let keyCounter = 0

/**
 * 去重 / 选择对齐 key：优先稳定 ID；缺失时用「角色+长度+文本前缀」内容指纹 + 元素身份标记。
 * 选择性导出 UI（selection.ts）对同一消息元素调用本函数得到同一 key（同元素 → 同 WeakMap 标记），与抽取期对齐。
 */
export function messageKey(el: HTMLElement, role: Role): string {
  const id = el.getAttribute('data-message-id') || el.id
  if (id) return id
  const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim()
  // 元素身份标记：同一 DOM 元素每次返回同一标记，不同元素必不同 → 内容指纹相同也不会误合并。
  let mark = keyMarks.get(el)
  if (!mark) {
    mark = `#${++keyCounter}`
    keyMarks.set(el, mark)
  }
  return `${role}:${text.length}:${text.slice(0, 60)}${mark}`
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
