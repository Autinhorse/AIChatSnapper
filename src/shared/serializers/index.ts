import type { Conversation } from '@/shared/conversation'
import { serializeJson } from './json'
import { serializeMarkdown } from './markdown'
import { serializeTxt } from './txt'

// 文本导出格式注册表。M5/M6 的 PDF/Word 走另一条二进制管线，不在此。
export type ExportFormat = 'json' | 'markdown' | 'txt'

export interface SerializedFile {
  /** MIME 类型，用于 data URL。 */
  mime: string
  /** 文件扩展名（不含点）。 */
  ext: string
  /** 文本内容。 */
  content: string
}

export function serialize(conv: Conversation, format: ExportFormat): SerializedFile {
  switch (format) {
    case 'json':
      return { mime: 'application/json', ext: 'json', content: serializeJson(conv) }
    case 'markdown':
      return { mime: 'text/markdown', ext: 'md', content: serializeMarkdown(conv) }
    case 'txt':
      return { mime: 'text/plain', ext: 'txt', content: serializeTxt(conv) }
  }
}
