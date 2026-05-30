// Service Worker（MV3 非持久化）。编排导出：序列化 ConversationModel → 下载落盘。
// 后续里程碑在此承载 PDF/Word 渲染、Notion 上传等长任务（状态须落 chrome.storage）。
import type { BackgroundRequest, BackgroundResponse, OffscreenResponse } from '@/shared/messages'
import type { Conversation } from '@/shared/conversation'
import { serialize, type TextFormat } from '@/shared/serializers'

const OFFSCREEN_URL = 'src/offscreen/index.html'

chrome.runtime.onInstalled.addListener(() => {
  console.log('[AIChatSnapper] service worker installed')
})

/** 文件名清洗：去掉非法字符，限长。M8 接入模板（{title}{date}{platform}）。 */
function sanitizeBase(title: string): string {
  const cleaned = title.replace(/[\\/:*?"<>|\n\r\t]+/g, ' ').replace(/\s+/g, ' ').trim()
  return (cleaned || 'conversation').slice(0, 120)
}

async function doExportText(conv: Conversation, format: TextFormat): Promise<BackgroundResponse> {
  const file = serialize(conv, format)
  const filename = `AIChatSnapper/${sanitizeBase(conv.title)}.${file.ext}`
  const url = `data:${file.mime};charset=utf-8,${encodeURIComponent(file.content)}`
  const downloadId = await chrome.downloads.download({ url, filename, saveAs: false })
  return { type: 'EXPORTED', filename, downloadId }
}

/** 重建 offscreen 文档（先关旧的）——确保始终用最新代码渲染，杜绝复用旧离屏文档。 */
async function ensureFreshOffscreen(): Promise<void> {
  if (await chrome.offscreen.hasDocument()) {
    await chrome.offscreen.closeDocument()
  }
  await chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: [chrome.offscreen.Reason.BLOBS],
    justification: '在本地生成可下载的 PDF / Word（字体/排版/公式渲染），不上传任何对话内容',
  })
}

async function doExportPdf(conv: Conversation): Promise<BackgroundResponse> {
  await ensureFreshOffscreen()
  const res = (await chrome.runtime.sendMessage({
    type: 'RENDER_PDF',
    conversation: conv,
    options: { version: chrome.runtime.getManifest().version },
  })) as OffscreenResponse
  if (res.type !== 'PDF_RENDERED') {
    return { type: 'ERROR', message: res.type === 'ERROR' ? res.message : 'PDF 渲染失败' }
  }
  const filename = `AIChatSnapper/${sanitizeBase(conv.title)}.pdf`
  const downloadId = await chrome.downloads.download({ url: res.url, filename, saveAs: false })
  return { type: 'EXPORTED', filename, downloadId }
}

async function doExportDocx(conv: Conversation): Promise<BackgroundResponse> {
  await ensureFreshOffscreen()
  const res = (await chrome.runtime.sendMessage({
    type: 'RENDER_DOCX',
    conversation: conv,
    options: { version: chrome.runtime.getManifest().version },
  })) as OffscreenResponse
  if (res.type !== 'DOCX_RENDERED') {
    return { type: 'ERROR', message: res.type === 'ERROR' ? res.message : 'Word 渲染失败' }
  }
  const filename = `AIChatSnapper/${sanitizeBase(conv.title)}.docx`
  const downloadId = await chrome.downloads.download({ url: res.url, filename, saveAs: false })
  return { type: 'EXPORTED', filename, downloadId }
}

async function handle(msg: BackgroundRequest): Promise<BackgroundResponse> {
  switch (msg.type) {
    case 'GET_VERSION':
      return { type: 'VERSION', version: chrome.runtime.getManifest().version }
    case 'EXPORT':
      if (msg.format === 'pdf') return doExportPdf(msg.conversation)
      if (msg.format === 'docx') return doExportDocx(msg.conversation)
      return doExportText(msg.conversation, msg.format)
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
