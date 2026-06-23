// 类型化消息协议 —— Popup / Content Script / Service Worker 三层通信的唯一契约。
// 约定（CLAUDE.md §五）：所有 sendMessage / 存储操作包 try-catch；Promise 版 API 的
// chrome.runtime.lastError 会以 reject 形式抛出，catch 即等价于检查 lastError。

import type { Conversation, Platform } from './conversation'
import type { ExportFormat } from './serializers'
import type { PdfOptions } from './pdf/doc-definition'
import type { LocaleCode } from './i18n' // type-only：不把 vue-i18n 拉进 SW 包

/** 探测结果：三个已支持平台 + 未识别。Conversation 自身的 platform 永不为 unknown。 */
export type DetectedPlatform = Platform | 'unknown'

// ── 请求：Popup → Content Script ──────────────────────────────
export type ContentRequest =
  | { type: 'PING' }
  | { type: 'DETECT_PLATFORM' }
  | { type: 'EXTRACT_CONVERSATION' }
  | { type: 'COLLECT_DIAGNOSTICS' }
  | { type: 'SET_SELECTION_MODE'; on: boolean }
  // SW 委托 content script 在【页面上下文】取同源图字节（同源 + cookie + Referer，免 CORS）。
  | { type: 'FETCH_IMAGES'; urls: string[] }

// ── 请求：Popup / Content → Service Worker ────────────────────
export type BackgroundRequest =
  | { type: 'GET_VERSION' }
  | {
      type: 'EXPORT'
      conversation: Conversation
      format: ExportFormat
      /** 预览页（M11）覆盖文件名主干；省略则用设置模板 buildNameBase 生成。 */
      filenameBase?: string
      /** 跳过落历史（1.5）。某些场景不希望本次导出进历史时置 true。 */
      skipHistory?: boolean
      /** 本次导出为合并产物 → 落历史时标记为 isMerged（历史页打徽标 + 禁止其再被合并）。 */
      recordAsMerged?: boolean
    }
  // ── Notion 集成（M14）。token 从设置读，不随消息传。 ──
  | { type: 'NOTION_TEST'; token: string }
  | { type: 'NOTION_SEARCH'; token: string }
  | { type: 'EXPORT_NOTION'; conversation: Conversation }
  // ── Google Docs 一键上传（M15）。OAuth + Drive API 在 SW 跑。 ──
  | { type: 'EXPORT_GDOCS'; conversation: Conversation }

// ── 响应 ──────────────────────────────────────────────────────
export interface PongResponse {
  type: 'PONG'
  platform: DetectedPlatform
  url: string
  title: string
}
export interface ConversationResponse {
  type: 'CONVERSATION'
  conversation: Conversation
}
export interface DiagnosticsResponse {
  type: 'DIAGNOSTICS'
  platform: DetectedPlatform
  /** 已匿名的 DOM 结构片段（无对话正文）。 */
  snippet: string
}
export interface SelectionModeResponse {
  type: 'SELECTION_MODE'
  /** 选择模式是否已激活（浮动面板 + checkbox 是否显示）。 */
  active: boolean
}
export interface ImagesFetchedResponse {
  type: 'IMAGES_FETCHED'
  /** url → { data URL（已降采样）, 字节数 }；取不到的 url 不在表内（SW 退占位）。 */
  map: Record<string, { dataUrl: string; bytes: number }>
}
export interface VersionResponse {
  type: 'VERSION'
  version: string
}
export interface ExportedResponse {
  type: 'EXPORTED'
  filename: string
  downloadId: number
}
export interface ErrorResponse {
  type: 'ERROR'
  message: string
}
// ── Notion 响应（M14）──
export interface NotionOkResponse {
  type: 'NOTION_OK'
  /** 集成/机器人名（测试连接用）。 */
  name: string
}
export interface NotionPagesResponse {
  type: 'NOTION_PAGES'
  pages: { id: string; title: string }[]
}
export interface NotionExportedResponse {
  type: 'NOTION_EXPORTED'
  /** 新建 Notion 页面 URL。 */
  url: string
}
export interface GDocsUploadedResponse {
  type: 'GDOCS_UPLOADED'
  /** 新建 Google 文档可打开链接。 */
  url: string
}

export type ContentResponse =
  | PongResponse
  | ConversationResponse
  | DiagnosticsResponse
  | SelectionModeResponse
  | ImagesFetchedResponse
  | ErrorResponse
export type BackgroundResponse =
  | VersionResponse
  | ExportedResponse
  | NotionOkResponse
  | NotionPagesResponse
  | NotionExportedResponse
  | GDocsUploadedResponse
  | ErrorResponse

// ── Service Worker → Offscreen Document（PDF/Word 在 offscreen 渲染：有 DOM + Blob URL）──
export type OffscreenRequest =
  | { type: 'RENDER_PDF'; conversation: Conversation; options?: PdfOptions }
  | { type: 'RENDER_DOCX'; conversation: Conversation; options?: { version?: string; locale?: LocaleCode } }
  | { type: 'RENDER_DOCX_B64'; conversation: Conversation; options?: { locale?: LocaleCode } }
  | { type: 'RENDER_IMAGE'; conversation: Conversation; options?: { theme?: 'light' | 'dark'; width?: number; locale?: LocaleCode } }
export interface PdfRenderedResponse {
  type: 'PDF_RENDERED'
  /** offscreen 上下文创建的 blob: URL，由 SW 交给 chrome.downloads 下载。 */
  url: string
}
export interface DocxRenderedResponse {
  type: 'DOCX_RENDERED'
  /** offscreen 上下文创建的 blob: URL，由 SW 交给 chrome.downloads 下载。 */
  url: string
}
export interface ImageRenderedResponse {
  type: 'IMAGE_RENDERED'
  /** offscreen 创建的 blob: URL 列表，由 SW 逐个交给 chrome.downloads。长对话按 canvas 高度上限切成多张。 */
  urls: string[]
  /** 内容超出最大分片数被截断（仅导出了前 N 张）→ SW 据此提示用户改用 PDF/Word。 */
  truncated?: boolean
}
export interface DocxB64Response {
  type: 'DOCX_B64'
  /** .docx 字节的 base64（供 SW 上传 Google Drive，blob URL 跨上下文不可用）。 */
  b64: string
}
export type OffscreenResponse =
  | PdfRenderedResponse
  | DocxRenderedResponse
  | DocxB64Response
  | ImageRenderedResponse
  | ErrorResponse

/** 从 URL 主机名判定平台。Content Script 与 Popup 共用。 */
export function detectPlatform(url: string): DetectedPlatform {
  try {
    const host = new URL(url).hostname
    if (host === 'chatgpt.com' || host === 'chat.openai.com') return 'chatgpt'
    if (host === 'claude.ai') return 'claude'
    if (host === 'gemini.google.com') return 'gemini'
    if (host === 'chat.deepseek.com') return 'deepseek'
    if (host === 'grok.com') return 'grok'
    if (host === 'www.perplexity.ai' || host === 'perplexity.ai') return 'perplexity'
    if (host === 'www.doubao.com' || host === 'doubao.com') return 'doubao'
    if (host === 'www.kimi.com' || host === 'kimi.com' || host === 'kimi.moonshot.cn') return 'kimi'
    if (host === 'chat.mistral.ai') return 'mistral'
    // 阿里 2025 起把消费版「千问」迁到新主域 qianwen.com（旧 tongyi.com / chat.qwen.ai 仍在）。
    if (host === 'www.qianwen.com' || host === 'qianwen.com' || host === 'www.tongyi.com' || host === 'tongyi.com' || host === 'chat.qwen.ai' || host === 'qwen.ai') return 'qwen'
  } catch {
    /* 非法 URL → unknown */
  }
  return 'unknown'
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/** 向 Service Worker 发消息，失败统一收敛为 ErrorResponse。 */
export async function sendToBackground(msg: BackgroundRequest): Promise<BackgroundResponse> {
  try {
    return (await chrome.runtime.sendMessage(msg)) as BackgroundResponse
  } catch (e) {
    return { type: 'ERROR', message: errText(e) }
  }
}

/** 向指定标签页的 Content Script 发消息，失败统一收敛为 ErrorResponse。 */
export async function sendToTab(tabId: number, msg: ContentRequest): Promise<ContentResponse> {
  try {
    return (await chrome.tabs.sendMessage(tabId, msg)) as ContentResponse
  } catch (e) {
    return { type: 'ERROR', message: errText(e) }
  }
}
