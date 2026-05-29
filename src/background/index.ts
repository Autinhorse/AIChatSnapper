// Service Worker（MV3 非持久化）。编排导出：序列化 ConversationModel → 下载落盘。
// 后续里程碑在此承载 PDF/Word 渲染、Notion 上传等长任务（状态须落 chrome.storage）。
import type { BackgroundRequest, BackgroundResponse } from '@/shared/messages'
import type { Conversation } from '@/shared/conversation'
import { serialize, type ExportFormat } from '@/shared/serializers'

chrome.runtime.onInstalled.addListener(() => {
  console.log('[AIChatSnapper] service worker installed')
})

/** 文件名清洗：去掉非法字符，限长。M8 接入模板（{title}{date}{platform}）。 */
function sanitizeBase(title: string): string {
  const cleaned = title.replace(/[\\/:*?"<>|\n\r\t]+/g, ' ').replace(/\s+/g, ' ').trim()
  return (cleaned || 'conversation').slice(0, 120)
}

async function doExport(conv: Conversation, format: ExportFormat): Promise<BackgroundResponse> {
  const file = serialize(conv, format)
  const filename = `AIChatSnapper/${sanitizeBase(conv.title)}.${file.ext}`
  const url = `data:${file.mime};charset=utf-8,${encodeURIComponent(file.content)}`
  const downloadId = await chrome.downloads.download({ url, filename, saveAs: false })
  return { type: 'EXPORTED', filename, downloadId }
}

async function handle(msg: BackgroundRequest): Promise<BackgroundResponse> {
  switch (msg.type) {
    case 'GET_VERSION':
      return { type: 'VERSION', version: chrome.runtime.getManifest().version }
    case 'EXPORT':
      return doExport(msg.conversation, msg.format)
    default:
      return { type: 'ERROR', message: `unknown background message: ${String((msg as { type?: unknown }).type)}` }
  }
}

chrome.runtime.onMessage.addListener((raw, _sender, sendResponse) => {
  handle(raw as BackgroundRequest)
    .then(sendResponse)
    .catch((e) => sendResponse({ type: 'ERROR', message: e instanceof Error ? e.message : String(e) }))
  return true // 异步应答
})
