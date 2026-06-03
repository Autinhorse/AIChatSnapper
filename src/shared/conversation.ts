// ─────────────────────────────────────────────────────────────────────────
// ConversationModel —— 本产品对外的【唯一统一数据格式】，是整个架构的根。
//
//   各平台 DOMAdapter ──→ Conversation ──→ 各格式 Serializer(JSON/MD/TXT/PDF/Word/…)
//
// 导出层与平台经此模型彻底解耦：新增平台只动 Adapter，新增格式只动 Serializer。
// 演进靠 schemaVersion；ContentBlock 为判别联合，可向后追加块类型而不破坏已有消费者。
//
// 范围说明：本文件定义【完整契约】。M1 的 ChatGPT Adapter 先填充其中一个子集
// （paragraph/heading/code/list/quote/table/image/math/html），M2 完善内联保真，
// M9 填充 thinking（推理/Deep Research）。未识别结构降级为 html 块，绝不丢内容。
// ─────────────────────────────────────────────────────────────────────────

/** ConversationModel 结构版本。破坏性结构调整时 +1。 */
export const SCHEMA_VERSION = 1

export type Platform =
  | 'chatgpt'
  | 'claude'
  | 'gemini'
  | 'deepseek'
  | 'grok'
  | 'perplexity'
  | 'doubao'
  | 'kimi'
  | 'mistral'
  | 'qwen'

export type Role = 'user' | 'assistant' | 'system' | 'tool'

// ── 内容块（判别联合）─────────────────────────────────────────
export interface ParagraphBlock {
  type: 'paragraph'
  /** 内联 Markdown 文本（**粗体**、`代码`、[链接](url)、$公式$ 等就地保留）。 */
  text: string
}
export interface HeadingBlock {
  type: 'heading'
  level: 1 | 2 | 3 | 4 | 5 | 6
  text: string
}
export interface CodeBlock {
  type: 'code'
  /** 语言标识（如 'python'），未知为 null。 */
  language: string | null
  /** 原始代码文本，未做任何转义。 */
  code: string
}
export interface ListItem {
  /** 该项的内联 Markdown 文本（不含其子列表）。 */
  text: string
  /** 嵌套子列表（完整 ListBlock，保留其有序/无序信息）。 */
  sublist?: ListBlock
}
export interface ListBlock {
  type: 'list'
  ordered: boolean
  items: ListItem[]
}
export interface QuoteBlock {
  type: 'quote'
  /** 引用可包含富内容，故递归承载块。 */
  blocks: ContentBlock[]
}
export interface TableBlock {
  type: 'table'
  headers: string[]
  rows: string[][]
}
export interface ImageBlock {
  type: 'image'
  /** 图片地址（原网页 src，可能是 http(s) 或 data:）。 */
  src: string
  alt: string
}
export interface MathBlock {
  type: 'math'
  /** 块级公式的原始 LaTeX。 */
  latex: string
}
export interface SvgBlock {
  type: 'svg'
  /** 内联 SVG 源（已清洗：去 script/foreignObject/事件处理器，补 xmlns）。
   *  Claude 等只能输出矢量图形/代码渲染——这是对话正文里直接画的 `<svg>`（非图标）。
   *  PDF 嵌【真矢量】（pdfmake svg 节点）；Word 光栅化为 PNG 内嵌；MD/预览保留源；TXT/Notion 文本占位。 */
  svg: string
  /** 无障碍标题（`<title>`/aria-label），无则空。 */
  alt?: string
}
export interface ThinkingBlock {
  type: 'thinking'
  /** 推理步骤 / Deep Research 折叠块的内容（M9 填充）。 */
  blocks: ContentBlock[]
}
export interface HtmlBlock {
  type: 'html'
  /** 兜底：未识别结构的原始 HTML，保证零内容丢失。 */
  html: string
}

export type ContentBlock =
  | ParagraphBlock
  | HeadingBlock
  | CodeBlock
  | ListBlock
  | QuoteBlock
  | TableBlock
  | ImageBlock
  | MathBlock
  | SvgBlock
  | ThinkingBlock
  | HtmlBlock

// ── 顶层结构 ──────────────────────────────────────────────────
export interface Message {
  /** 平台原生消息 ID；缺失时由 Adapter 兜底生成。 */
  id: string
  role: Role
  content: ContentBlock[]
}

export interface Conversation {
  schemaVersion: number
  platform: Platform
  /** 对话标题（取自页面，未做文件名清洗）。 */
  title: string
  /** 来源 URL。 */
  url: string
  /** 抓取时刻（ISO 8601）。 */
  capturedAt: string
  /** 可识别到的模型名（如 'gpt-4o'），未知则省略。 */
  model?: string
  /** 前言 / 导出说明（M11 预览页可编辑）；存在则各格式在正文前渲染。可含换行。 */
  preface?: string
  messages: Message[]
}
