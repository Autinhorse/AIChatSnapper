// Notion API 客户端（M14）。在 Service Worker 跑：host_permissions 让扩展请求绕过 CORS。
// 限速（~3 req/s）+ 429 重试 + 单次 ≤100 顶层块分批。Token 由调用方传入（BYOK，本地存）。

import type { Conversation } from '@/shared/conversation'
import type { LocaleCode } from '@/shared/i18n'
import { buildNotionBlocks, type NotionBlock } from './blocks'

const API = 'https://api.notion.com/v1'
const NOTION_VERSION = '2022-06-28'
const MIN_INTERVAL_MS = 360 // ~3 req/s
const MAX_CHILDREN = 100

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

let lastCall = 0
async function throttle(): Promise<void> {
  const now = Date.now()
  const wait = MIN_INTERVAL_MS - (now - lastCall)
  if (wait > 0) await sleep(wait)
  lastCall = Date.now()
}

interface NotionError {
  message?: string
  code?: string
}

// Notion token 全是可见 ASCII（ntn_…/secret_…）。粘贴时常混入隐形非 ASCII 字符（零宽空格、不间断空格、
// 全角字符等），直接塞进 Authorization header 会让 fetch 抛「String contains non ISO-8859-1 code point」。
// 故拼 header 前剥掉所有非可见-ASCII 字符（0x21–0x7E 之外）：既防崩，也使真正无效的 token 正常走 401。
function sanitizeToken(token: string): string {
  return token.replace(/[^\x21-\x7E]/g, '')
}

async function notionFetch<T>(token: string, path: string, method: string, body?: unknown): Promise<T> {
  const safeToken = sanitizeToken(token)
  for (let attempt = 0; attempt < 4; attempt++) {
    await throttle()
    let res: Response
    try {
      res = await fetch(`${API}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${safeToken}`,
          'Notion-Version': NOTION_VERSION,
          'Content-Type': 'application/json',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch (e) {
      throw new Error(`网络错误：${e instanceof Error ? e.message : String(e)}`)
    }
    if (res.status === 429) {
      const retry = Number(res.headers.get('Retry-After') ?? '1')
      await sleep(Math.max(1, retry) * 1000)
      continue
    }
    const json = (await res.json().catch(() => ({}))) as T & NotionError
    if (!res.ok) {
      const msg = json.message || `Notion API ${res.status}`
      throw new Error(res.status === 401 ? 'Token 无效或未授权（401）' : msg)
    }
    return json
  }
  throw new Error('Notion 请求多次限流后仍失败（429）')
}

/** 测试连接：返回机器人/集成名。 */
export async function notionTest(token: string): Promise<string> {
  const me = await notionFetch<{ name?: string; bot?: { owner?: unknown } }>(token, '/users/me', 'GET')
  return me.name || 'Notion'
}

export interface NotionPage {
  id: string
  title: string
}

function extractTitle(page: { properties?: Record<string, { type?: string; title?: { plain_text?: string }[] }> }): string {
  const props = page.properties ?? {}
  for (const k of Object.keys(props)) {
    if (props[k]?.type === 'title') {
      const text = (props[k].title ?? []).map((t) => t.plain_text ?? '').join('')
      return text || '(无标题)'
    }
  }
  return '(无标题)'
}

/** 列出 integration 可访问的页面（供父页面下拉选）。 */
export async function notionSearch(token: string): Promise<NotionPage[]> {
  const res = await notionFetch<{ results: { id: string; properties?: Record<string, never> }[] }>(token, '/search', 'POST', {
    filter: { value: 'page', property: 'object' },
    page_size: 50,
  })
  return res.results.map((p) => ({ id: p.id, title: extractTitle(p) }))
}

/**
 * 从 Notion 页面 URL 或裸 ID 抽取 32 位十六进制页面 ID（带不带连字符都接受）。
 * Notion ID 在 URL 末段 → 取最后一段连续 hex 的末 32 位（避免前缀文本里的 hex 字符如 "Pag**e**" 造成移位窗口）。
 */
export function parsePageId(input: string): string | null {
  const runs = input.trim().replace(/-/g, '').match(/[0-9a-fA-F]{32,}/g)
  if (!runs) return null
  return runs[runs.length - 1].slice(-32)
}

async function createPage(token: string, parentPageId: string, title: string, children: NotionBlock[]): Promise<{ id: string; url: string }> {
  return notionFetch(token, '/pages', 'POST', {
    parent: { page_id: parentPageId },
    properties: { title: { title: [{ text: { content: title || 'AI 对话' } }] } },
    children,
  })
}

async function appendChildren(token: string, blockId: string, children: NotionBlock[]): Promise<void> {
  await notionFetch(token, `/blocks/${blockId}/children`, 'PATCH', { children })
}

/** 把对话写入 Notion：在父页面下建子页面 + 分批 append 原生块。返回新页面 URL。 */
export async function exportToNotion(token: string, parentPageId: string, conv: Conversation, locale: LocaleCode = 'en'): Promise<string> {
  const all = buildNotionBlocks(conv, locale)
  const first = all.slice(0, MAX_CHILDREN)
  const page = await createPage(token, parentPageId, conv.title, first)
  for (let i = MAX_CHILDREN; i < all.length; i += MAX_CHILDREN) {
    await appendChildren(token, page.id, all.slice(i, i + MAX_CHILDREN))
  }
  return page.url
}
