// 通义千问 适配器（qianwen.com 新主域 / tongyi.com / chat.qwen.ai，阿里；三域同一前端）。
// DOM 锚点（基于 2026-06-01 旧站 + 2026-06-05 qianwen.com 真实页面 HTML 核对）：
//   用户提问  `[class*="message-select-wrapper-question"]`（正文在 `[class*="question-text-card"]`）
//   助手答案  `[class*="message-select-wrapper-answer"]`（正文在 `[class*="markdown-pc-special-class"]`，
//             KaTeX 带 annotation 原文 LaTeX）
// 两者 DOM 顺序交替，混合选择器 + roleOf 判别（哈希后缀类用属性子串选择器匹配）。
// ⚠️ 类名带哈希后缀（CSS Modules），改版风险高 → M4 监控。

import type { ContentBlock, Role } from '@/shared/conversation'
import { bodyBlocks, extractConversation } from './shared'
import type { DOMAdapter } from './types'

const USER_SEL = '[class*="message-select-wrapper-question"]'
const ASSIST_SEL = '[class*="message-select-wrapper-answer"]'
const MESSAGE_SEL = `${USER_SEL}, ${ASSIST_SEL}`
const USER_CONTENT = '[class*="question-text-card"]'
const ASSIST_CONTENT = '[class*="markdown-pc-special-class"]'
// 生成图回答里每张图带悬浮操作菜单 `<div class="popMenuItem-…" data-sc-action="onClick">…添加到对话/下载</div>`
// （非 <button>/role=button，walker 拦不住 → 文字被当正文抽进来）。抽取前剥掉这些菜单项。
const MENU_NOISE = '[class*="popMenuItem"]'

const roleOf = (el: HTMLElement): Role => (el.matches(USER_SEL) ? 'user' : 'assistant')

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

export const qwenAdapter: DOMAdapter = {
  platform: 'qwen',
  messageSelector: MESSAGE_SEL,
  roleOf,

  canExtract(): boolean {
    return document.querySelector(ASSIST_SEL) !== null
  },

  extract(opts) {
    return extractConversation(
      'qwen',
      {
        selector: MESSAGE_SEL,
        roleOf,
        contentOf: (el, role) => {
          if (role === 'user') return userBlocks(el)
          return bodyBlocks(el, ASSIST_CONTENT, MENU_NOISE) // 全取顶层正文容器、剥图片操作菜单噪音
        },
      },
      opts,
    )
  },
}
