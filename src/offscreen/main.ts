// Offscreen Document：本地渲染矢量 PDF（offscreen 有 DOM + URL.createObjectURL，SW 两者都没有）。
// 仅响应 RENDER_PDF，其余消息一律忽略（避免与 SW/content 的应答冲突）。
import pdfMake from 'pdfmake/build/pdfmake.js'
import vfs from 'pdfmake/build/vfs_fonts.js'
import { Packer } from 'docx'
import { buildDocDefinition } from '@/shared/pdf/doc-definition'
import type { MathRenderer } from '@/shared/pdf/doc-definition'
import { buildDocx, type MathPng } from '@/shared/docx/doc-builder'
import { conversationHasCJK } from '@/shared/cjk'
import type { ContentBlock, Conversation } from '@/shared/conversation'
import type { OffscreenRequest, OffscreenResponse } from '@/shared/messages'

// 0.2.23 的 vfs_fonts 为扁平 { 'Roboto-Regular.ttf': base64, … }（类型声明可能是旧形状）。
const pm = pdfMake as unknown as {
  vfs: Record<string, string>
  fonts: Record<string, unknown>
  createPdf(dd: unknown): { getBlob(cb: (blob: Blob) => void): void }
}
pm.vfs = vfs as unknown as Record<string, string>

// ── 按需 CJK 字体（方案 A：检测到中文才下载，缓存后离线）────────────────────
// ⚠️ URL 先用公共 CDN（jsDelivr/expo-google-fonts 的真 TTF），日后可换自托管到 browserextensions.co。
const CJK_CACHE = 'aichatsnapper-fonts-v1'
const CJK_FILES: Record<string, string> = {
  'NotoSansSC-Regular.ttf': 'https://cdn.jsdelivr.net/npm/@expo-google-fonts/noto-sans-sc/NotoSansSC_400Regular.ttf',
  'NotoSansSC-Bold.ttf': 'https://cdn.jsdelivr.net/npm/@expo-google-fonts/noto-sans-sc/NotoSansSC_700Bold.ttf',
}
let cjkReady = false

function abToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let bin = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(bin)
}

/** 取字体字节：先查 CacheStorage，未命中再联网下载并缓存（之后离线）。 */
async function loadFontBytes(url: string): Promise<ArrayBuffer> {
  const cache = await caches.open(CJK_CACHE)
  let res = await cache.match(url)
  if (!res) {
    res = await fetch(url, { mode: 'cors' })
    if (!res.ok) throw new Error(`中文字体下载失败 (${res.status})`)
    await cache.put(url, res.clone())
  }
  return res.arrayBuffer()
}

/** 确保 CJK 字体已注册到 pdfmake（含 Latin+CJK，整篇用它）。失败抛错（无网且无缓存时）。 */
async function ensureCjkFont(): Promise<void> {
  if (cjkReady) return
  for (const [file, url] of Object.entries(CJK_FILES)) {
    pm.vfs[file] = abToBase64(await loadFontBytes(url))
  }
  pm.fonts = {
    ...pm.fonts,
    NotoSansSC: {
      normal: 'NotoSansSC-Regular.ttf',
      bold: 'NotoSansSC-Bold.ttf',
      italics: 'NotoSansSC-Regular.ttf',
      bolditalics: 'NotoSansSC-Bold.ttf',
    },
  }
  cjkReady = true
}

// MathJax 隔离加载：动态 import，失败也绝不拖垮整个导出（公式降级为文本）。
// null=未尝试；undefined=不可用；函数=可用。
let mathRenderer: MathRenderer | null | undefined = null
async function getMathRenderer(): Promise<MathRenderer | undefined> {
  if (mathRenderer !== null) return mathRenderer ?? undefined
  try {
    const mod = await import('@/shared/pdf/math')
    mathRenderer = mod.texToSvg
  } catch (e) {
    console.error('[AIChatSnapper] MathJax 加载失败，公式降级为文本：', e)
    mathRenderer = undefined
  }
  return mathRenderer ?? undefined
}

async function renderPdf(msg: Extract<OffscreenRequest, { type: 'RENDER_PDF' }>): Promise<OffscreenResponse> {
  console.log(`[AIChatSnapper] 渲染 PDF：${msg.conversation.messages.length} 条消息`)
  // 含 CJK → 用 Noto Sans SC（含 Latin，整篇统一），否则默认 Roboto。
  const cjk = conversationHasCJK(msg.conversation)
  if (cjk) await ensureCjkFont()
  const renderMath = await getMathRenderer()
  const docDefinition = buildDocDefinition(msg.conversation, {
    ...msg.options,
    font: cjk ? 'NotoSansSC' : 'Roboto',
    renderMath,
  })
  // 运行时的 pdfmake UMD getBlob 是回调式（与 @types 的 Promise 签名不符）——以运行时为准。
  const blob = await new Promise<Blob>((resolve, reject) => {
    try {
      pm.createPdf(docDefinition).getBlob((b) => resolve(b))
    } catch (e) {
      reject(e instanceof Error ? e : new Error(String(e)))
    }
  })
  console.log(`[AIChatSnapper] PDF 完成：${(blob.size / 1024).toFixed(0)} KB`)
  return { type: 'PDF_RENDERED', url: URL.createObjectURL(blob) }
}

// ── Word (.docx) 渲染 ────────────────────────────────────────────
/** 递归收集所有块级公式 LaTeX（含 quote/thinking 内的），供 offscreen 预光栅化为 PNG。 */
function collectBlockMath(conv: Conversation): string[] {
  const out: string[] = []
  const walk = (blocks: ContentBlock[]): void => {
    for (const b of blocks) {
      if (b.type === 'math') out.push(b.latex)
      else if (b.type === 'quote' || b.type === 'thinking') walk(b.blocks)
    }
  }
  conv.messages.forEach((m) => walk(m.content))
  return out
}

// math-png 隔离加载（动态 import，内部拉 MathJax）；失败则块公式降级为文本。
let texToPng: ((latex: string) => Promise<MathPng | null>) | null | undefined = null
async function getTexToPng(): Promise<((latex: string) => Promise<MathPng | null>) | undefined> {
  if (texToPng !== null) return texToPng ?? undefined
  try {
    const mod = await import('@/shared/docx/math-png')
    texToPng = mod.texToPng
  } catch (e) {
    console.error('[AIChatSnapper] math-png 加载失败，块公式降级为文本：', e)
    texToPng = undefined
  }
  return texToPng ?? undefined
}

async function renderDocx(msg: Extract<OffscreenRequest, { type: 'RENDER_DOCX' }>): Promise<OffscreenResponse> {
  console.log(`[AIChatSnapper] 渲染 Word：${msg.conversation.messages.length} 条消息`)
  // 预光栅化所有块公式（按 LaTeX 去重）→ Map，供纯函数 buildDocx 同步查表。
  const mathMap = new Map<string, MathPng>()
  const latexes = Array.from(new Set(collectBlockMath(msg.conversation)))
  if (latexes.length) {
    const render = await getTexToPng()
    if (render) {
      for (const tex of latexes) {
        const png = await render(tex)
        if (png) mathMap.set(tex, png)
      }
    }
  }
  const doc = buildDocx(msg.conversation, {
    version: msg.options?.version,
    renderMath: (tex) => mathMap.get(tex) ?? null,
  })
  const blob = await Packer.toBlob(doc)
  console.log(`[AIChatSnapper] Word 完成：${(blob.size / 1024).toFixed(0)} KB`)
  return { type: 'DOCX_RENDERED', url: URL.createObjectURL(blob) }
}

chrome.runtime.onMessage.addListener((raw, _sender, sendResponse) => {
  const msg = raw as OffscreenRequest
  const render = msg?.type === 'RENDER_PDF' ? renderPdf(msg) : msg?.type === 'RENDER_DOCX' ? renderDocx(msg) : null
  if (!render) return false // 不是给 offscreen 的，放行给其它监听者
  render
    .then(sendResponse)
    .catch((e) => {
      console.error('[AIChatSnapper] 渲染失败：', e)
      sendResponse({ type: 'ERROR', message: e instanceof Error ? e.message : String(e) })
    })
  return true
})

console.log('[AIChatSnapper] offscreen PDF/Word renderer ready')
