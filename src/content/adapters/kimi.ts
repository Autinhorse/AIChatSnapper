// Kimi 适配器（kimi.com / kimi.moonshot.cn，月之暗面）。
// DOM 锚点（基于 2026-06-01 + 2026-06-06 真实页面 HTML 核对）：
//   每条消息  `.segment-container`
//   角色      用户含 `.user-content`（纯文本输入）→ user；否则 assistant（助手含 `.markdown`）
//   助手正文  `.markdown`（渲染后的 Markdown；代码块 .segment-code 含 <pre>，语言在 .segment-code-lang）
//   图片      `img.image-main`【在 .markdown 之外】——代码解释器工具结果图（.ipython-images-list /
//             .toolcall-container 内）+ 用户上传附件（.attachment-list 内）→ 须按段补抓（见 segmentImages）。
// ⚠️ Kimi 的 KaTeX 同豆包：只渲 `.katex-html` 视觉，无 annotation/无 katex-display → DOM 无 LaTeX 源，
//    公式无法还原（复杂分式/根号导出会错乱）；非公式内容正常。改版风险高 → M4 监控。

import type { ContentBlock, Role } from '@/shared/conversation'
import { bodyBlocks, extractConversation } from './shared'
import type { DOMAdapter } from './types'

const MESSAGE_SEL = '.segment-container'
const USER_CONTENT = '.user-content'
const ASSIST_CONTENT = '.markdown'
// Kimi 表格渲染带一条工具栏 header.table-actions（含 .table-title「segment.table」未译 i18n key +
// 下载/复制图标按钮 + 「common.copy」文案）→ 在 .markdown 内，bodyBlocks 会把这些 UI 噪音当正文抽出
// （文字泄漏 + 图标 SVG 被放大）。抽取前按选择器剥掉（克隆删除、不动 live 页面）。
const NOISE_SEL = '.table-actions'

const roleOf = (el: HTMLElement): Role => (el.querySelector(USER_CONTENT) ? 'user' : 'assistant')

// 补抓 .markdown 之外的内容图：Kimi 把工具结果图（ipython 生成的图表）和用户上传附件放在 `img.image-main`
// （`.markdown` 之外的 .toolcall-container / .attachment-list 里）→ bodyBlocks(.markdown) 够不到。
// 按 src 去重；跳过 .markdown 内的（domToBlocks 已抽）；头像是 img.user-avatar、不命中 .image-main，天然排除。
function segmentImages(el: HTMLElement, blocks: ContentBlock[]): void {
  const seen = new Set(blocks.filter((b): b is Extract<ContentBlock, { type: 'image' }> => b.type === 'image').map((b) => b.src))
  for (const img of Array.from(el.querySelectorAll<HTMLImageElement>('img.image-main'))) {
    if (img.closest(ASSIST_CONTENT)) continue // 在 .markdown 内 → 已抽
    const src = img.getAttribute('src') ?? ''
    if (!src || seen.has(src)) continue
    seen.add(src)
    blocks.push({ type: 'image', src, alt: img.getAttribute('alt') ?? '' })
  }
}

function userBlocks(el: HTMLElement): ContentBlock[] {
  const root = el.querySelector<HTMLElement>(USER_CONTENT) ?? el
  const text = (root.innerText ?? root.textContent ?? '').trim()
  if (!text) return []
  return text
    .split(/\n{2,}/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t): ContentBlock => ({ type: 'paragraph', text: t }))
}

export const kimiAdapter: DOMAdapter = {
  platform: 'kimi',
  messageSelector: MESSAGE_SEL,
  roleOf,

  canExtract(): boolean {
    return document.querySelector(MESSAGE_SEL) !== null
  },

  extract(opts) {
    return extractConversation(
      'kimi',
      {
        selector: MESSAGE_SEL,
        roleOf,
        contentOf: (el, role) => {
          const blocks = role === 'user' ? userBlocks(el) : bodyBlocks(el, ASSIST_CONTENT, NOISE_SEL) // 全取顶层正文容器（防多段丢内容）+ 剥表格工具栏噪音
          segmentImages(el, blocks) // 补抓 .markdown 之外的工具结果图/附件图（image-main）
          return blocks
        },
      },
      opts,
    )
  },
}
