import type { Conversation } from '@/shared/conversation'

// JSON 导出：直接序列化 ConversationModel，是面向开发者的结构化数据，
// 也是本产品对外的统一数据格式（与 schemaVersion 配套）。
export function serializeJson(conv: Conversation): string {
  return JSON.stringify(conv, null, 2)
}
