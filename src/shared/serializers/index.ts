import type { Conversation } from '@/shared/conversation'
import { serializeJson } from './json'
import { serializeMarkdown } from './markdown'
import { serializeTxt } from './txt'

// 导出格式。文本格式走 serialize()；'pdf'（M5，二进制）走 offscreen+pdfmake 另一条管线。
export type ExportFormat = 'json' | 'markdown' | 'txt' | 'pdf'
/** 文本类格式（serialize() 处理的子集，不含 pdf）。 */
export type TextFormat = Exclude<ExportFormat, 'pdf'>

export interface SerializedFile {
  /** MIME 类型，用于 data URL。 */
  mime: string
  /** 文件扩展名（不含点）。 */
  ext: string
  /** 文本内容。 */
  content: string
}

export function serialize(conv: Conversation, format: TextFormat): SerializedFile {
  switch (format) {
    case 'json':
      return { mime: 'application/json', ext: 'json', content: serializeJson(conv) }
    case 'markdown':
      return { mime: 'text/markdown', ext: 'md', content: serializeMarkdown(conv) }
    case 'txt':
      return { mime: 'text/plain', ext: 'txt', content: serializeTxt(conv) }
  }
}
