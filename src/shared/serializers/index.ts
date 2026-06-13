import type { Conversation } from '@/shared/conversation'
import type { LocaleCode } from '@/shared/i18n'
import { serializeJson } from './json'
import { serializeMarkdown } from './markdown'
import { serializeTxt } from './txt'

// 导出格式。文本格式走 serialize()；二进制格式 'pdf'(M5)/'docx'(M6)/'image'(M13) 各走 offscreen 渲染管线。
export type ExportFormat = 'json' | 'markdown' | 'txt' | 'pdf' | 'docx' | 'image'
/** 文本类格式（serialize() 处理的子集，不含二进制 pdf/docx/image）。 */
export type TextFormat = Exclude<ExportFormat, 'pdf' | 'docx' | 'image'>

export interface SerializedFile {
  /** MIME 类型，用于 data URL。 */
  mime: string
  /** 文件扩展名（不含点）。 */
  ext: string
  /** 文本内容。 */
  content: string
}

// locale：导出内容语言（角色名/来源/思考过程等标签）。JSON 是机器数据、不本地化。默认 'en'。
export function serialize(conv: Conversation, format: TextFormat, locale: LocaleCode = 'en'): SerializedFile {
  switch (format) {
    case 'json':
      return { mime: 'application/json', ext: 'json', content: serializeJson(conv) }
    case 'markdown':
      return { mime: 'text/markdown', ext: 'md', content: serializeMarkdown(conv, locale) }
    case 'txt':
      return { mime: 'text/plain', ext: 'txt', content: serializeTxt(conv, locale) }
  }
}
