import type { Conversation } from '@/shared/conversation'
import { serializeJson } from './json'

// 导出格式注册表。M2 追加 'markdown' | 'txt'，M5/M6 PDF/Word 走另一条二进制管线。
export type ExportFormat = 'json'

export interface SerializedFile {
  /** MIME 类型，用于 data URL。 */
  mime: string
  /** 文件扩展名（不含点）。 */
  ext: string
  /** 文本内容。 */
  content: string
}

export function serialize(conv: Conversation, format: ExportFormat): SerializedFile {
  if (format === 'json') {
    return { mime: 'application/json', ext: 'json', content: serializeJson(conv) }
  }
  throw new Error(`unsupported export format: ${String(format)}`)
}
