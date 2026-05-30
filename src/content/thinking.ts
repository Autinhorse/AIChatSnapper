// 思考过程 / 推理步骤 / Deep Research 抽取（M9）。
// ⚠️ best-effort：各平台「思考」UI 是折叠块、类名多为混淆/Angular 自定义元素，且只有推理模型才有，
//    选择器随上游改版极易失效 → 候选选择器 + 文案 toggle 兜底双保险，并由 M4 监控/真实页面校准。
// 默认不抽（includeThinking=false）；开启后作为独立 ThinkingBlock 置于答案之前，序列化层已支持
//   （MD <details>、TXT [思考过程]、PDF/Word thinking 分支、JSON 原样）。

import type { ThinkingBlock } from '@/shared/conversation'
import { domToBlocks } from './dom-to-blocks'

// 思考/推理/研究的文案识别（多语言 best-effort）。
const THINKING_RE = /思考(过程)?|推理(过程|步骤)?|深度研究|研究过程|reasoning|thinking|thought|deep\s*research/i

export interface ThinkingSpec {
  /** 候选「思考」容器选择器（按序试，命中且非答案即取）。 */
  selectors: string[]
  /** 答案容器选择器：避免把最终答案误当思考（如 Claude `.standard-markdown`、ChatGPT/Gemini `.markdown`）。 */
  excludeSelector?: string
}

/** 在消息元素内抽取思考块；找不到返回 null（默认行为不变）。 */
export function extractThinking(el: HTMLElement, spec: ThinkingSpec): ThinkingBlock | null {
  // 1) 候选选择器
  for (const sel of spec.selectors) {
    let node: HTMLElement | null = null
    try {
      node = el.querySelector<HTMLElement>(sel)
    } catch {
      continue // 非法/不支持的选择器（如部分环境的 :has）跳过
    }
    if (node && !isAnswer(node, spec.excludeSelector)) {
      const blocks = domToBlocks(node)
      if (blocks.length) return { type: 'thinking', blocks }
    }
  }
  // 2) 文案 toggle 兜底：找文字像「思考过程 / View reasoning」的按钮/摘要，取其关联内容区。
  for (const t of Array.from(el.querySelectorAll<HTMLElement>('button, summary, [role="button"]'))) {
    const label = (t.textContent ?? '').replace(/\s+/g, ' ').trim()
    if (label.length > 24 || !THINKING_RE.test(label)) continue
    const container = (t.nextElementSibling as HTMLElement | null) ?? t.parentElement
    if (!container || isAnswer(container, spec.excludeSelector)) continue
    // 去掉那条 toggle 文案本身被当成段落的情况
    const blocks = domToBlocks(container).filter(
      (b) => !(b.type === 'paragraph' && b.text.length <= 24 && THINKING_RE.test(b.text)),
    )
    if (blocks.length) return { type: 'thinking', blocks }
  }
  return null
}

function isAnswer(node: HTMLElement, excludeSelector?: string): boolean {
  if (!excludeSelector) return false
  try {
    return node.matches(excludeSelector) || node.querySelector(excludeSelector) !== null
  } catch {
    return false
  }
}
