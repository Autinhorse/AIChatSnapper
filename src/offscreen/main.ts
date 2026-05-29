// Offscreen Document：本地渲染矢量 PDF（offscreen 有 DOM + URL.createObjectURL，SW 两者都没有）。
// 仅响应 RENDER_PDF，其余消息一律忽略（避免与 SW/content 的应答冲突）。
import pdfMake from 'pdfmake/build/pdfmake.js'
import vfs from 'pdfmake/build/vfs_fonts.js'
import { buildDocDefinition } from '@/shared/pdf/doc-definition'
import type { OffscreenRequest, OffscreenResponse } from '@/shared/messages'

// 0.2.23 的 vfs_fonts 为扁平 { 'Roboto-Regular.ttf': base64, … }（类型声明可能是旧形状）。
;(pdfMake as unknown as { vfs: unknown }).vfs = vfs

async function renderPdf(msg: OffscreenRequest): Promise<OffscreenResponse> {
  const docDefinition = buildDocDefinition(msg.conversation, msg.options)
  // 运行时的 pdfmake UMD（build/pdfmake.js）的 getBlob 是【回调式】，与 @types 的 Promise
  // 签名不符——以运行时为准（否则报 "getBlob is an async method and needs a callback argument"）。
  const created = pdfMake.createPdf(docDefinition) as unknown as { getBlob(cb: (blob: Blob) => void): void }
  const blob = await new Promise<Blob>((resolve) => created.getBlob(resolve))
  return { type: 'PDF_RENDERED', url: URL.createObjectURL(blob) }
}

chrome.runtime.onMessage.addListener((raw, _sender, sendResponse) => {
  const msg = raw as OffscreenRequest
  if (msg?.type !== 'RENDER_PDF') return false // 不是给 offscreen 的，放行给其它监听者
  renderPdf(msg)
    .then(sendResponse)
    .catch((e) => sendResponse({ type: 'ERROR', message: e instanceof Error ? e.message : String(e) }))
  return true
})

console.log('[AIChatSnapper] offscreen PDF renderer ready')
