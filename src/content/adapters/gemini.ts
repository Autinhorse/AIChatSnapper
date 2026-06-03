// Gemini 适配器（gemini.google.com）。
// DOM 锚点（best-effort，截至当前 Gemini，Angular 自定义元素）：
//   用户消息  `<user-query>`（正文在 `.query-text` / `.user-query-bubble*`）
//   模型回复  `<model-response>`（正文在 `.markdown` 容器，渲染后的 Markdown）
// 助手内容根优先取 `.markdown`，取不到退回节点本身让 walker 递归。
// ⚠️ Angular 结构改版风险高 → M4 自动化监控 + 失败上报。

import type { ContentBlock, Role } from '@/shared/conversation'
import { domToBlocks } from '../dom-to-blocks'
import { extractThinking } from '../thinking'
import { bodyBlocks, extractConversation } from './shared'
import type { DOMAdapter } from './types'

const USER_SEL = 'user-query'
const MODEL_SEL = 'model-response'
const MESSAGE_SEL = `${USER_SEL}, ${MODEL_SEL}`

// 思考块候选（M9，best-effort；Gemini 2.x thinking 的 model-thoughts / Angular 自定义元素）。
const THINKING_SEL = ['model-thoughts', '[class*="thinking"]', '[class*="thought"]', '[class*="reasoning"]']

const roleOf = (el: HTMLElement): Role => (el.tagName.toLowerCase() === USER_SEL ? 'user' : 'assistant')

// Gemini 生成图（Imagen）在 `<generated-image><single-image><button class=image-button><img src="blob:…">`。
// ❌ 不能只靠 domToBlocks(.markdown)：实测 live 抽取时该图【不在 el.querySelector('.markdown') 返回的容器内】
//   （Angular 动态结构 + 图的 <img> 包在 button 里被 walker 跳过）→ 整段漏图（抽出 0 image 块）。
// 故直接扫整个 model-response 的 single/generated-image 补抓，按 src 去重（已被 domToBlocks 抽到的不重复）。
function generatedImages(el: HTMLElement, have: ContentBlock[]): ContentBlock[] {
  const seen = new Set(have.filter((b): b is Extract<ContentBlock, { type: 'image' }> => b.type === 'image').map((b) => b.src))
  const out: ContentBlock[] = []
  for (const img of Array.from(el.querySelectorAll<HTMLImageElement>('single-image img, generated-image img'))) {
    const src = img.getAttribute('src') ?? ''
    // blob:（最常见）/ http(s) / data:，排除 svg 图标；懒加载未就绪（src 空/占位）则本轮跳过，留待更新采集补。
    if (/^(https?:|blob:|data:)/i.test(src) && !/\.svg($|\?)/i.test(src) && !seen.has(src)) {
      seen.add(src)
      out.push({ type: 'image', src, alt: img.getAttribute('alt') ?? '' })
    }
  }
  return out
}

export const geminiAdapter: DOMAdapter = {
  platform: 'gemini',
  messageSelector: MESSAGE_SEL,
  roleOf,

  canExtract(): boolean {
    return document.querySelector(MESSAGE_SEL) !== null
  },

  extract(opts) {
    const includeThinking = opts?.includeThinking ?? false
    return extractConversation('gemini', {
      selector: MESSAGE_SEL,
      roleOf,
      contentOf: (el, role) => {
        if (role === 'user') {
          return domToBlocks(el.querySelector<HTMLElement>('.query-text, .user-query-bubble-with-background') ?? el)
        }
        const answer = bodyBlocks(el, '.markdown') // 全取所有顶层 .markdown（防多段被拆丢内容）
        // 生成图补抓（不依赖 .markdown 嵌套；按 src 去重）。
        answer.push(...generatedImages(el, answer))
        if (!includeThinking) return answer
        const t = extractThinking(el, { selectors: THINKING_SEL, excludeSelector: '.markdown' })
        return t ? [t, ...answer] : answer
      },
    }, opts)
  },
}
