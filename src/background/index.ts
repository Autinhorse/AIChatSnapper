// Service Worker（MV3 非持久化）。编排导出：序列化 ConversationModel → 下载落盘。
// 后续里程碑在此承载 PDF/Word 渲染、Notion 上传等长任务（状态须落 chrome.storage）。
import type { BackgroundRequest, BackgroundResponse, OffscreenResponse } from '@/shared/messages'
import { detectPlatform } from '@/shared/messages'
import type { Conversation } from '@/shared/conversation'
import { serialize, type TextFormat } from '@/shared/serializers'
import { buildNameBase, loadSettings, sanitizeFilename, type PdfSettings } from '@/shared/settings'
import { resolveExportLocale } from '@/shared/export-i18n'
import type { LocaleCode } from '@/shared/i18n'
import { exportToNotion, notionSearch, notionTest } from '@/shared/notion/client'
import { isGoogleConfigured, uploadDocxAsGoogleDoc } from '@/shared/gdocs/client'
import { recordExport } from '@/shared/history'
import { inlineImages } from './inline-images'

const OFFSCREEN_URL = 'src/offscreen/index.html'

chrome.runtime.onInstalled.addListener(() => {
  console.log('[AIChatSnapper] service worker installed')
})

async function doExportText(conv: Conversation, format: TextFormat, subdir: string, base: string, locale: LocaleCode): Promise<BackgroundResponse> {
  const file = serialize(conv, format, locale)
  const filename = `${subdir}/${base}.${file.ext}`
  const url = `data:${file.mime};charset=utf-8,${encodeURIComponent(file.content)}`
  const downloadId = await chrome.downloads.download({ url, filename, saveAs: false })
  return { type: 'EXPORTED', filename, downloadId }
}

/** 重建 offscreen 文档（先关旧的）——确保始终用最新代码渲染，杜绝复用旧离屏文档。 */
async function ensureFreshOffscreen(): Promise<void> {
  console.log('[AIChatSnapper] ensureFreshOffscreen：关旧→建新')
  if (await chrome.offscreen.hasDocument()) {
    await chrome.offscreen.closeDocument()
  }
  await chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: [chrome.offscreen.Reason.BLOBS],
    justification: '在本地生成可下载的 PDF / Word（字体/排版/公式渲染），不上传任何对话内容',
  })
  console.log('[AIChatSnapper] ensureFreshOffscreen：离屏文档就绪')
}

// 离屏渲染兜底超时：离屏文档若异常（脚本崩溃 / 渲染挂死 / 被网络事件回收）会【迟迟不应答】，SW 的
// sendMessage 会一直 await 到 5 分钟硬上限被杀 → popup 收到通用「message channel closed」天书。
// 用 Promise.race 把「无响应」转成【明确的超时 ERROR】回 popup，并在 SW 控制台打点定位是哪一步死的。
const OFFSCREEN_TIMEOUT_MS = 90_000

async function callOffscreen(msg: { type: string; [k: string]: unknown }): Promise<OffscreenResponse> {
  console.log(`[AIChatSnapper] →离屏 ${msg.type}`)
  const res = await Promise.race<OffscreenResponse>([
    chrome.runtime.sendMessage(msg) as Promise<OffscreenResponse>,
    new Promise<OffscreenResponse>((resolve) =>
      setTimeout(
        () => resolve({ type: 'ERROR', message: `离屏渲染 ${OFFSCREEN_TIMEOUT_MS / 1000}s 无响应（离屏文档异常/网络阻塞），请重试` }),
        OFFSCREEN_TIMEOUT_MS,
      ),
    ),
  ]).catch((e) => ({ type: 'ERROR', message: e instanceof Error ? e.message : String(e) }) as OffscreenResponse)
  console.log(`[AIChatSnapper] ←离屏 ${msg.type} → ${res.type}`, res.type === 'ERROR' ? res.message : '')
  return res
}

async function doExportPdf(conv: Conversation, subdir: string, base: string, pdf: PdfSettings, locale: LocaleCode): Promise<BackgroundResponse> {
  await ensureFreshOffscreen()
  const res = await callOffscreen({
    type: 'RENDER_PDF',
    conversation: conv,
    options: { version: chrome.runtime.getManifest().version, ...pdf, locale },
  })
  if (res.type !== 'PDF_RENDERED') {
    return { type: 'ERROR', message: res.type === 'ERROR' ? res.message : 'PDF 渲染失败' }
  }
  const filename = `${subdir}/${base}.pdf`
  const downloadId = await chrome.downloads.download({ url: res.url, filename, saveAs: false })
  return { type: 'EXPORTED', filename, downloadId }
}

async function doExportDocx(conv: Conversation, subdir: string, base: string, locale: LocaleCode): Promise<BackgroundResponse> {
  await ensureFreshOffscreen()
  const res = await callOffscreen({
    type: 'RENDER_DOCX',
    conversation: conv,
    options: { version: chrome.runtime.getManifest().version, locale },
  })
  if (res.type !== 'DOCX_RENDERED') {
    return { type: 'ERROR', message: res.type === 'ERROR' ? res.message : 'Word 渲染失败' }
  }
  const filename = `${subdir}/${base}.docx`
  const downloadId = await chrome.downloads.download({ url: res.url, filename, saveAs: false })
  return { type: 'EXPORTED', filename, downloadId }
}

async function doExportImage(conv: Conversation, subdir: string, base: string, theme: 'light' | 'dark', locale: LocaleCode): Promise<BackgroundResponse> {
  await ensureFreshOffscreen()
  const res = await callOffscreen({ type: 'RENDER_IMAGE', conversation: conv, options: { theme, locale } })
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
      console.log(`[AIChatSnapper] SW 收到 EXPORT：format=${msg.format} 消息=${msg.conversation.messages.length}`)
      // 图片字节内联：同源平台图委托 content script（页面上下文），跨域 CDN 图 SW 取（host_permissions）。
      await inlineImages(msg.conversation, await resolvePlatformTab(sender))
      console.log('[AIChatSnapper] inlineImages 完成 → 进入序列化/渲染')
      // 文件名按用户设置的模板生成；一次导出共用同一 {subdir, base}（多文件场景不漂移）。
      // 预览页（M11）可传 filenameBase 覆盖（已清洗）。
      const settings = await loadSettings()
      // 导出内容语言跟随界面语言设置（'auto' → 系统语言）。各格式标签（角色名/来源/页脚等）据此本地化。
      const locale = resolveExportLocale(settings.locale, chrome.i18n?.getUILanguage?.())
      const nb = buildNameBase(msg.conversation, settings)
      const subdir = nb.subdir
      const base = msg.filenameBase ? sanitizeFilename(msg.filenameBase, nb.base) : nb.base
      const result =
        msg.format === 'pdf'
          ? await doExportPdf(msg.conversation, subdir, base, settings.pdf, locale)
          : msg.format === 'docx'
            ? await doExportDocx(msg.conversation, subdir, base, locale)
            : msg.format === 'image'
              ? await doExportImage(msg.conversation, subdir, base, settings.pdf.theme, locale)
              : await doExportText(msg.conversation, msg.format, subdir, base, locale)
      // 成功导出 → 落历史（1.5 合并地基；图片已内联 → 自包含）。失败吞掉，不阻断已完成的导出。
      // 合并产物也落库，但标记 isMerged（历史页打徽标 + 禁止再被合并，避免嵌套包壳）。
      if (result.type === 'EXPORTED' && !msg.skipHistory)
        await recordExport(msg.conversation, msg.format, { isMerged: msg.recordAsMerged })
      return result
    }
    case 'NOTION_TEST':
      return { type: 'NOTION_OK', name: await notionTest(msg.token) }
    case 'NOTION_SEARCH':
      return { type: 'NOTION_PAGES', pages: await notionSearch(msg.token) }
    case 'EXPORT_NOTION': {
      const settings = await loadSettings()
      const { notion } = settings
      if (!notion.token || !notion.parentPageId) {
        return { type: 'ERROR', message: '请先在设置中配置 Notion Token 与父页面' }
      }
      const locale = resolveExportLocale(settings.locale, chrome.i18n?.getUILanguage?.())
      const url = await exportToNotion(notion.token, notion.parentPageId, msg.conversation, locale)
      await recordExport(msg.conversation, 'notion')
      return { type: 'NOTION_EXPORTED', url }
    }
    case 'EXPORT_GDOCS': {
      if (!isGoogleConfigured()) {
        return { type: 'ERROR', message: '未配置 Google OAuth 客户端（manifest client_id 为空）' }
      }
      // 离屏渲 docx → base64 → 上传 Drive 转 Google 文档。先内联图片字节（docx 现已内嵌图，同 EXPORT）。
      await inlineImages(msg.conversation, await resolvePlatformTab(sender))
      const gdocsLocale = resolveExportLocale((await loadSettings()).locale, chrome.i18n?.getUILanguage?.())
      await ensureFreshOffscreen()
      const res = await callOffscreen({ type: 'RENDER_DOCX_B64', conversation: msg.conversation, options: { locale: gdocsLocale } })
      if (res.type !== 'DOCX_B64') {
        return { type: 'ERROR', message: res.type === 'ERROR' ? res.message : 'Word 渲染失败' }
      }
      const url = await uploadDocxAsGoogleDoc(msg.conversation.title, res.b64)
      await recordExport(msg.conversation, 'gdocs')
      // ⚠ 首次导出需 interactive OAuth → 会弹 Google 同意窗 → popup 失焦被关 → 等结果的 await 断、结果丢，
      //   用户以为「没反应」需再点一次。对策：SW 这里【主动打开生成的 Google 文档】，即便 popup 已关也有
      //   明确反馈（看到文档打开 = 成功）。token 缓存后续导出 popup 存活，内联也会显示链接（双保险，不冲突）。
      try {
        await chrome.tabs.create({ url })
      } catch {
        /* 打开标签失败（极少）→ 不影响：popup 若存活仍显示链接 */
      }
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
