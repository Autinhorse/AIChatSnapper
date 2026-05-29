// 适配器共享层。三平台的助手消息都是「Markdown 渲染的 HTML」，抽取流程同构：
// 「一个混合选择器选出所有消息节点（按文档序）→ 逐个判角色 + 取内容根 → domToBlocks」。
// 各平台 Adapter 只需提供选择器 / 角色判定 / 内容根定位三件事。

import type { Conversation, Message, Platform, Role } from '@/shared/conversation'
import { SCHEMA_VERSION } from '@/shared/conversation'
import { domToBlocks } from '../dom-to-blocks'

export interface TurnSpec {
  /** 选中所有消息节点（user/assistant 混合，依赖 querySelectorAll 的文档序）。 */
  selector: string
  /** 判定某消息节点的角色。 */
  roleOf: (el: HTMLElement) => Role
  /** 取承载内容的根元素（默认节点本身；walker 会递归穿过包装层）。 */
  contentRootOf?: (el: HTMLElement) => HTMLElement
}

export function extractByTurns(platform: Platform, spec: TurnSpec): Conversation {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(spec.selector))
  const messages: Message[] = nodes.map((node, i) => ({
    id: node.id || `msg-${i}`,
    role: spec.roleOf(node),
    content: domToBlocks(spec.contentRootOf?.(node) ?? node),
  }))
  return {
    schemaVersion: SCHEMA_VERSION,
    platform,
    title: cleanTitle(document.title, platform),
    url: location.href,
    capturedAt: new Date().toISOString(),
    messages,
  }
}

const TITLE_SUFFIX: Record<Platform, RegExp> = {
  chatgpt: /\s*[-–|]\s*ChatGPT\s*$/i,
  claude: /\s*[-–|]\s*Claude(\.ai)?\s*$/i,
  gemini: /\s*[-–|]\s*Gemini\s*$/i,
}

/** 去掉页面标题里的站点后缀，得到对话标题。 */
export function cleanTitle(raw: string, platform: Platform): string {
  return raw.replace(TITLE_SUFFIX[platform], '').trim() || raw.trim() || `${platform} 对话`
}
