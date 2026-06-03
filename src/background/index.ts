// Service Worker（MV3 非持久化）。编排导出：序列化 ConversationModel → 下载落盘。
// 后续里程碑在此承载 PDF/Word 渲染、Notion 上传等长任务（状态须落 chrome.storage）。
import type { BackgroundRequest, BackgroundResponse, OffscreenResponse } from '@/shared/messages'
import { detectPlatform } from '@/shared/messages'
import type { Conversation } from '@/shared/conversation'
import { serialize, type TextFormat } from '@/shared/serializers'
import { buildNameBase, loadSettings, sanitizeFilename, type PdfSettings } from '@/shared/settings'
import { exportToNotion, notionSearch, notionTest } from '@/shared/notion/client'
import { isGoogleConfigured, uploadDocxAsGoogleDoc } from '@/shared/gdocs/client'
import { inlineImages } from './inline-images'

const OFFSCREEN_URL = 'src/offscreen/index.html'

chrome.runtime.onInstalled.addListener(() => {
  console.log('[AIChatSnapper] service worker installed')
})

async function doExportText(conv: Conversation, format: TextFormat, subdir: string, base: string): Promise<BackgroundResponse> {
  const file = serialize(conv, format)
  const filename = `${subdir}/${base}.${file.ext}`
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

async function doExportPdf(conv: Conversation, subdir: string, base: string, pdf: PdfSettings): Promise<BackgroundResponse> {
  await ensureFreshOffscreen()
  const res = (await chrome.runtime.sendMessage({
    type: 'RENDER_PDF',
    conversation: conv,
    options: { version: chrome.runtime.getManifest().version, ...pdf },
  })) as OffscreenResponse
  if (res.type !== 'PDF_RENDERED') {
    return { type: 'ERROR', message: res.type === 'ERROR' ? res.message : 'PDF 渲染失败' }
  }
  const filename = `${subdir}/${base}.pdf`
  const downloadId = await chrome.downloads.download({ url: res.url, filename, saveAs: false })
  return { type: 'EXPORTED', filename, downloadId }
}

async function doExportDocx(conv: Conversation, subdir: string, base: string): Promise<BackgroundResponse> {
  await ensureFreshOffscreen()
  const res = (await chrome.runtime.sendMessage({
    type: 'RENDER_DOCX',
    conversation: conv,
    options: { version: chrome.runtime.getManifest().version },
  })) as OffscreenResponse
  if (res.type !== 'DOCX_RENDERED') {
    return { type: 'ERROR', message: res.type === 'ERROR' ? res.message : 'Word 渲染失败' }
  }
  const filename = `${subdir}/${base}.docx`
  const downloadId = await chrome.downloads.download({ url: res.url, filename, saveAs: false })
  return { type: 'EXPORTED', filename, downloadId }
}

async function doExportImage(conv: Conversation, subdir: string, base: string, theme: 'light' | 'dark'): Promise<BackgroundResponse> {
  await ensureFreshOffscreen()
  const res = (await chrome.runtime.sendMessage({
    type: 'RENDER_IMAGE',
    conversation: conv,
    options: { theme },
  })) as OffscreenResponse
  if (res.type !== 'IMAGE_RENDERED') {
    return { type: 'ERROR', message: res.type === 'ERROR' ? res.message : '图片渲染失败' }
  }
  // 长对话切成多张：单张用 base.png，多张用 base-1.png / base-2.png …
  const multi = res.urls.length > 1
  let firstId = -1
  for (let i = 0; i < res.urls.length; i++) {
    const filename = multi ? `${subdir}/${base}-${i + 1}.png` : `${subdir}/${base}.png`
    const id = await chrome.downloads.download({ url: res.urls[i], filename, saveAs: false })
    if (i === 0) firstId = id
  }
  const filename = multi ? `${subdir}/${base}-1.png（共 ${res.urls.length} 张${res.truncated ? '，对话过长已截断，余下请用 PDF/Word' : ''}）` : `${subdir}/${base}.png`
  return { type: 'EXPORTED', filename, downloadId: firstId }
}

/**
 * 定位承载对话的平台标签页（用于把同源图委托 content script 取字节）。
 *  • 选择性导出（content 发起）→ sender.tab 即平台页；
 *  • popup 发起 → sender.tab 为空 → 查当前活动标签页；
 *  • 预览页发起（独立扩展页）→ sender.tab 是扩展页（非平台）→ 退而查所有标签页里第一个受支持平台页。
 */
async function resolvePlatformTab(sender?: chrome.runtime.MessageSender): Promise<{ tabId?: number; tabUrl?: string }> {
  const isPlatform = (url?: string): boolean => !!url && detectPlatform(url) !== 'unknown'
  if (sender?.tab?.id != null && isPlatform(sender.tab.url)) return { tabId: sender.tab.id, tabUrl: sender.tab.url }
  try {
    const [active] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (active?.id != null && isPlatform(active.url)) return { tabId: active.id, tabUrl: active.url }
    // 活动页非平台（如从预览页导出）→ 全局找第一个受支持平台标签页。
    const all = await chrome.tabs.query({})
    const hit = all.find((t) => t.id != null && isPlatform(t.url))
    if (hit?.id != null) return { tabId: hit.id, tabUrl: hit.url }
  } catch {
    /* 无可用标签页 → 同源图退占位 */
  }
  return {}
}

async function handle(msg: BackgroundRequest, sender?: chrome.runtime.MessageSender): Promise<BackgroundResponse> {
  switch (msg.type) {
    case 'GET_VERSION':
      return { type: 'VERSION', version: chrome.runtime.getManifest().version }
    case 'EXPORT': {
      // 图片字节内联：同源平台图委托 content script（页面上下文），跨域 CDN 图 SW 取（host_permissions）。
      await inlineImages(msg.conversation, await resolvePlatformTab(sender))
      // 文件名按用户设置的模板生成；一次导出共用同一 {subdir, base}（多文件场景不漂移）。
      // 预览页（M11）可传 filenameBase 覆盖（已清洗）。
      const settings = await loadSettings()
      const nb = buildNameBase(msg.conversation, settings)
      const subdir = nb.subdir
      const base = msg.filenameBase ? sanitizeFilename(msg.filenameBase, nb.base) : nb.base
      if (msg.format === 'pdf') return doExportPdf(msg.conversation, subdir, base, settings.pdf)
      if (msg.format === 'docx') return doExportDocx(msg.conversation, subdir, base)
      if (msg.format === 'image') return doExportImage(msg.conversation, subdir, base, settings.pdf.theme)
      return doExportText(msg.conversation, msg.format, subdir, base)
    }
    case 'NOTION_TEST':
      return { type: 'NOTION_OK', name: await notionTest(msg.token) }
    case 'NOTION_SEARCH':
      return { type: 'NOTION_PAGES', pages: await notionSearch(msg.token) }
    case 'EXPORT_NOTION': {
      const { notion } = await loadSettings()
      if (!notion.token || !notion.parentPageId) {
        return { type: 'ERROR', message: '请先在设置中配置 Notion Token 与父页面' }
      }
      const url = await exportToNotion(notion.token, notion.parentPageId, msg.conversation)
      return { type: 'NOTION_EXPORTED', url }
    }
    case 'EXPORT_GDOCS': {
      if (!isGoogleConfigured()) {
        return { type: 'ERROR', message: '未配置 Google OAuth 客户端（manifest client_id 为空）' }
      }
      // 离屏渲 docx → base64 → 上传 Drive 转 Google 文档。先内联图片字节（docx 现已内嵌图，同 EXPORT）。
      await inlineImages(msg.conversation, await resolvePlatformTab(sender))
      await ensureFreshOffscreen()
      const res = (await chrome.runtime.sendMessage({ type: 'RENDER_DOCX_B64', conversation: msg.conversation })) as OffscreenResponse
      if (res.type !== 'DOCX_B64') {
        return { type: 'ERROR', message: res.type === 'ERROR' ? res.message : 'Word 渲染失败' }
      }
      const url = await uploadDocxAsGoogleDoc(msg.conversation.title, res.b64)
      return { type: 'GDOCS_UPLOADED', url }
    }
    default:
      return { type: 'ERROR', message: `unknown background message: ${String((msg as { type?: unknown }).type)}` }
  }
}

chrome.runtime.onMessage.addListener((raw, sender, sendResponse) => {
  handle(raw as BackgroundRequest, sender)
    .then(sendResponse)
    .catch((e) => sendResponse({ type: 'ERROR', message: e instanceof Error ? e.message : String(e) }))
  return true // 异步应答
})
