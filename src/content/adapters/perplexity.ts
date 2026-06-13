// Perplexity 适配器（perplexity.ai）。答案引擎：每个回合是「提问(query) → 答案(answer，带引用源)」。
// DOM 锚点（基于 2026-06-01 真实页面 HTML 核对）：
//   用户提问  `.group\/query`（Tailwind group 名）
//   助手答案  `.prose`（答案 Markdown 容器，含 KaTeX 公式 annotation；引用源为 data-pplx-citation 内联链接）
// 两者 DOM 顺序交替（q,a,q,a…）。用混合选择器 + roleOf 判别。
// ⚠️ Perplexity 类名多为 Tailwind 工具类/group 名，改版风险高 → M4 监控。

import { domToBlocks } from '../dom-to-blocks'
import { extractConversation } from './shared'
import { isFaviconSrc } from '@/shared/image-hosts'
import type { DOMAdapter } from './types'
import type { ContentBlock, Role } from '@/shared/conversation'

const USER_SEL = '.group\\/query'
const ASSIST_SEL = '.prose'
const MESSAGE_SEL = `${USER_SEL}, ${ASSIST_SEL}`

const roleOf = (el: HTMLElement): Role => (el.matches(USER_SEL) ? 'user' : 'assistant')

// ❌ Perplexity 生成图渲染在【.prose 之外、DOM 树里隔很远（实测共同祖先在 13 层之上）】的独立媒体面板，
//    类名全 Tailwind 无稳定锚点 → domToBlocks(.prose) 抓不到（用户实测办公室插画导出无图）。
//    从 .prose 向上找【第一个含「.prose 外内容图」的祖先】当回合容器，扫其内容图补抓；守卫「该祖先只含本条
//    .prose」防跨回合误抓。过滤模糊背景副本(blur)/附件缩略(alt=Attachment)/头像(avatar)。
function appendGeneratedImages(prose: HTMLElement, blocks: ContentBlock[]): void {
  const seen = new Set(
    blocks.filter((b): b is Extract<ContentBlock, { type: 'image' }> => b.type === 'image').map((b) => b.src),
  )
  let turn: HTMLElement | null = prose.parentElement
  for (let depth = 0; depth < 16 && turn; depth++, turn = turn.parentElement) {
    const imgs = Array.from(turn.querySelectorAll<HTMLImageElement>('img')).filter((img) => {
      if (prose.contains(img)) return false // 正文内的图 domToBlocks 已抓
      const src = img.getAttribute('src') ?? ''
      const alt = img.getAttribute('alt') ?? ''
      const cls = img.getAttribute('class') ?? ''
      return /^(https?:|blob:|data:)/i.test(src) && !isFaviconSrc(src) && !/blur/.test(cls) && !/avatar/i.test(cls) && !!alt && alt !== 'Attachment'
    })
    if (!imgs.length) continue
    // 第一个含图祖先即回合边界 → 停。仅当只含本条 .prose（不跨回合）才采纳。
    if (turn.querySelectorAll(ASSIST_SEL).length <= 1) {
      for (const img of imgs) {
        const src = img.getAttribute('src') ?? ''
        if (seen.has(src)) continue
        seen.add(src)
        blocks.push({ type: 'image', src, alt: img.getAttribute('alt') ?? '' })
      }
    }
    return
  }
}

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
        contentOf: (el, role) => {
          const blocks = domToBlocks(el)
          if (role === 'assistant') appendGeneratedImages(el, blocks) // 补抓 .prose 之外的生成图
          return blocks
        },
      },
      opts,
    )
  },
}
