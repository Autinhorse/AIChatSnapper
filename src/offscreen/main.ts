// Offscreen Document：本地渲染矢量 PDF（offscreen 有 DOM + URL.createObjectURL，SW 两者都没有）。
// 仅响应 RENDER_PDF，其余消息一律忽略（避免与 SW/content 的应答冲突）。
import pdfMake from 'pdfmake/build/pdfmake.js'
import vfs from 'pdfmake/build/vfs_fonts.js'
import { Packer } from 'docx'
import { buildDocDefinition } from '@/shared/pdf/doc-definition'
import type { MathRenderer } from '@/shared/pdf/doc-definition'
import { buildDocx, type MathPng, type DocxImage } from '@/shared/docx/doc-builder'
import { getBrandAssets } from './brand-assets'
import { resolveBranding } from '@/shared/branding'
import { conversationHasCJK, conversationHasCode } from '@/shared/cjk'
import type { ContentBlock, Conversation } from '@/shared/conversation'
import type { OffscreenRequest, OffscreenResponse } from '@/shared/messages'

// 0.2.23 的 vfs_fonts 为扁平 { 'Roboto-Regular.ttf': base64, … }（类型声明可能是旧形状）。
const pm = pdfMake as unknown as {
  vfs: Record<string, string>
  fonts: Record<string, unknown>
  createPdf(dd: unknown): { getBlob(cb: (blob: Blob) => void): void }
}
pm.vfs = vfs as unknown as Record<string, string>
// 显式注册默认 Roboto（normal/bold/italics/bolditalics）。⚠ 不能依赖 pdfmake 的隐式默认：
// ensureCjkFont/ensureMonoFont 用 `pm.fonts = {...pm.fonts, X}` 重建字体字典，若 Roboto 未显式存在就被丢掉
// → 英文对话（defaultStyle.font='Roboto'）一遇粗体（标题/表头等，几乎每篇都有）即报
// "Font 'Roboto' in style 'bold' is not defined" → 抛在异步 getBlob 里 → 离屏未捕获崩溃 → 通道关闭。
// 中文对话用 NotoSansSC（下方已显式注册含 bold），故长期只测中文从未暴露此坑。vfs 自带这 4 个 ttf。
pm.fonts = {
  Roboto: {
    normal: 'Roboto-Regular.ttf',
    bold: 'Roboto-Medium.ttf',
    italics: 'Roboto-Italic.ttf',
    bolditalics: 'Roboto-MediumItalic.ttf',
  },
}

// ── 按需 CJK 字体（方案 A：检测到中文才下载，缓存后离线）────────────────────
// ⚠️ URL 先用公共 CDN（jsDelivr/expo-google-fonts 的真 TTF），日后可换自托管到 browserextensions.co。
const CJK_CACHE = 'aichatsnapper-fonts-v1'
const CJK_FILES: Record<string, string> = {
  'NotoSansSC-Regular.ttf': 'https://cdn.jsdelivr.net/npm/@expo-google-fonts/noto-sans-sc/NotoSansSC_400Regular.ttf',
  'NotoSansSC-Bold.ttf': 'https://cdn.jsdelivr.net/npm/@expo-google-fonts/noto-sans-sc/NotoSansSC_700Bold.ttf',
}
let cjkReady = false

// ── 按需等宽字体（代码块 / ASCII 框线表 / 美术字对齐用）──────────────────────────
// DejaVu Sans Mono：真等宽 + 符号覆盖极广（框线单/双线、块 █▀▄、阴影 ░▒▓、圆角 ╭╮╰╯、
// 四分弧 ◜◝◟◞、● ○、✓✔⚠★→√ 等，fontkit 实测），333KB TTF（jsDelivr 的 dejavu-fonts-ttf）。
// 选它而非 JetBrains Mono（112KB）：后者缺四分弧 ◜◝◟◞ 等几何符，AI 美术字会缺字（用户实测）。
// 许可证为 Bitstream Vera/Arev 自由许可，可随扩展分发。仅当对话含代码块才下载；
// 与 CJK 不同这是「锦上添花」——下载失败则代码回退比例字体、不中断导出（不破离线承诺）。
const MONO_FILE = 'DejaVuSansMono.ttf'
const MONO_URL = 'https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf/DejaVuSansMono.ttf'
let monoReady = false

function abToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let bin = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(bin)
}

// 字体首次下载超时：网络抖动（ERR_NETWORK_CHANGED）/ 断网（ERR_INTERNET_DISCONNECTED）时 fetch 可能【挂起不返回】
// → 离屏 RENDER_PDF 迟迟不应答 → popup 等到通道关闭、报通用「message channel closed」天书。加超时把「挂死」
// 转成明确的网络错误（offscreen 监听器会把它作为 ERROR 应答回 popup），用户得到「请联网后重试」而非天书。
const FONT_FETCH_TIMEOUT_MS = 20_000

/** 取字体字节：先查 CacheStorage，未命中再联网下载并缓存（之后离线）。无网/网络抖动 → 明确报错（不挂死）。 */
async function loadFontBytes(url: string): Promise<ArrayBuffer> {
  const cache = await caches.open(CJK_CACHE)
  let res = await cache.match(url)
  if (!res) {
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), FONT_FETCH_TIMEOUT_MS)
    try {
      res = await fetch(url, { mode: 'cors', signal: ctl.signal })
    } catch {
      // fetch 直接 reject（断网/CORS）或被 abort（超时/网络抖动）→ 统一归为「需联网」，避免挂死成通道关闭错误。
      throw new Error('首次导出需联网下载字体（仅首次，缓存后即可离线），请检查网络后重试')
    } finally {
      clearTimeout(timer)
    }
    if (!res.ok) throw new Error(`字体下载失败 (${res.status})，请稍后重试`)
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

/** 确保等宽字体已注册到 pdfmake。best-effort：调用方 try/catch，失败则代码块回退比例字体。 */
async function ensureMonoFont(): Promise<void> {
  if (monoReady) return
  pm.vfs[MONO_FILE] = abToBase64(await loadFontBytes(MONO_URL))
  // 仅 Regular（代码高亮 run 不用粗/斜）；4 种风格都映射到 Regular，避免多下载。
  pm.fonts = {
    ...pm.fonts,
    Mono: { normal: MONO_FILE, bold: MONO_FILE, italics: MONO_FILE, bolditalics: MONO_FILE },
  }
  monoReady = true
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
  // 含代码块 → 按需下载等宽字体（代码/框线表对齐）。best-effort：失败则代码回退比例字体，不中断。
  let mono = false
  if (conversationHasCode(msg.conversation)) {
    try {
      await ensureMonoFont()
      mono = true
    } catch (e) {
      console.warn('[AIChatSnapper] 等宽字体下载失败，代码块回退比例字体：', e)
    }
  }
  const renderMath = await getMathRenderer()
  const brand = await getBrandAssets() // best-effort：失败则 logo 缺省，页眉降级为纯文字链接
  const docDefinition = buildDocDefinition(msg.conversation, {
    ...msg.options,
    font: cjk ? 'NotoSansSC' : 'Roboto',
    monoFont: mono,
    renderMath,
    brand: { website: brand.website?.dataUrl, plugin: brand.plugin?.dataUrl, config: resolveBranding() },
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

/** 递归收集所有 data URL 图片（含 quote/thinking 内），供 offscreen 预解析为字节+尺寸。 */
function collectImageDataUrls(conv: Conversation): string[] {
  const out: string[] = []
  const walk = (blocks: ContentBlock[]): void => {
    for (const b of blocks) {
      if (b.type === 'image') {
        if (b.src.startsWith('data:')) out.push(b.src)
      } else if (b.type === 'quote' || b.type === 'thinking') walk(b.blocks)
    }
  }
  conv.messages.forEach((m) => walk(m.content))
  return out
}

/** 预解析所有 data URL 图片 → Map（按 src 去重），供纯函数 buildDocx 同步查表内嵌。best-effort。 */
async function buildImageMap(conv: Conversation): Promise<Map<string, DocxImage>> {
  const map = new Map<string, DocxImage>()
  const srcs = Array.from(new Set(collectImageDataUrls(conv)))
  if (!srcs.length) return map
  try {
    const { dataUrlToImage } = await import('@/shared/docx/image-data')
    for (const src of srcs) {
      try {
        const img = await dataUrlToImage(src)
        if (img) map.set(src, img)
      } catch {
        /* 单图解析失败 → 跳过，降级为文本占位 */
      }
    }
  } catch (e) {
    console.error('[AIChatSnapper] image-data 加载失败，图片降级为文本占位：', e)
  }
  return map
}

/** 预光栅化所有块公式（按 LaTeX 去重）→ Map，供纯函数 buildDocx 同步查表。 */
async function buildMathMap(conv: Conversation): Promise<Map<string, MathPng>> {
  const map = new Map<string, MathPng>()
  const latexes = Array.from(new Set(collectBlockMath(conv)))
  if (!latexes.length) return map
  const render = await getTexToPng()
  if (render) {
    for (const tex of latexes) {
      const png = await render(tex)
      if (png) map.set(tex, png)
    }
  }
  return map
}

/** 递归收集所有内联 SVG（含 quote/thinking 内），供 offscreen 光栅化为 PNG。 */
function collectSvgs(conv: Conversation): string[] {
  const out: string[] = []
  const walk = (blocks: ContentBlock[]): void => {
    for (const b of blocks) {
      if (b.type === 'svg') out.push(b.svg)
      else if (b.type === 'quote' || b.type === 'thinking') walk(b.blocks)
    }
  }
  conv.messages.forEach((m) => walk(m.content))
  return out
}

/** 预光栅化所有内联 SVG（按源去重）→ Map（docx 无矢量 → PNG），供纯函数 buildDocx 同步查表。best-effort。 */
async function buildSvgMap(conv: Conversation): Promise<Map<string, MathPng>> {
  const map = new Map<string, MathPng>()
  const svgs = Array.from(new Set(collectSvgs(conv)))
  if (!svgs.length) return map
  try {
    const { svgToPng } = await import('@/shared/docx/math-png')
    for (const svg of svgs) {
      try {
        const png = await svgToPng(svg)
        if (png) map.set(svg, png)
      } catch {
        /* 单个 SVG 光栅化失败 → 跳过，降级为文本占位 */
      }
    }
  } catch (e) {
    console.error('[AIChatSnapper] svgToPng 加载失败，SVG 降级为文本占位：', e)
  }
  return map
}

async function renderDocx(msg: Extract<OffscreenRequest, { type: 'RENDER_DOCX' }>): Promise<OffscreenResponse> {
  console.log(`[AIChatSnapper] 渲染 Word：${msg.conversation.messages.length} 条消息`)
  const [mathMap, imageMap, svgMap, brand] = await Promise.all([buildMathMap(msg.conversation), buildImageMap(msg.conversation), buildSvgMap(msg.conversation), getBrandAssets()])
  const doc = buildDocx(msg.conversation, {
    version: msg.options?.version,
    locale: msg.options?.locale,
    renderMath: (tex) => mathMap.get(tex) ?? null,
    renderImage: (src) => imageMap.get(src) ?? null,
    renderSvg: (svg) => svgMap.get(svg) ?? null,
    brand: { website: brand.website?.docx, plugin: brand.plugin?.docx, config: resolveBranding() },
  })
  const blob = await Packer.toBlob(doc)
  console.log(`[AIChatSnapper] Word 完成：${(blob.size / 1024).toFixed(0)} KB（内嵌图 ${imageMap.size} / SVG ${svgMap.size}）`)
  return { type: 'DOCX_RENDERED', url: URL.createObjectURL(blob) }
}

// Google Docs 上传（M15）：SW 拿不到离屏 blob URL → 离屏渲 docx 后返回 base64 字节给 SW 上传 Drive。
async function renderDocxB64(msg: Extract<OffscreenRequest, { type: 'RENDER_DOCX_B64' }>): Promise<OffscreenResponse> {
  const [mathMap, imageMap, svgMap, brand] = await Promise.all([buildMathMap(msg.conversation), buildImageMap(msg.conversation), buildSvgMap(msg.conversation), getBrandAssets()])
  const doc = buildDocx(msg.conversation, {
    locale: msg.options?.locale,
    renderMath: (tex) => mathMap.get(tex) ?? null,
    renderImage: (src) => imageMap.get(src) ?? null,
    renderSvg: (svg) => svgMap.get(svg) ?? null,
    brand: { website: brand.website?.docx, plugin: brand.plugin?.docx, config: resolveBranding() },
  })
  const b64 = await Packer.toBase64String(doc)
  return { type: 'DOCX_B64', b64 }
}

// ── 图片 / 长图分享卡片渲染（M13）────────────────────────────────
// 走「我们自己生成的干净 HTML（buildCardHtml）→ html2canvas」路线——受控环境，绕开当年截任意网页的坑。
// html2canvas 动态 import 隔离（仅图片导出时拉），离屏 DOM 渲染后 toBlob PNG。
async function renderImage(msg: Extract<OffscreenRequest, { type: 'RENDER_IMAGE' }>): Promise<OffscreenResponse> {
  console.log(`[AIChatSnapper] 渲染图片：${msg.conversation.messages.length} 条消息`)
  const { buildCardHtml } = await import('@/shared/preview')
  const html2canvas = (await import('html2canvas')).default
  const width = msg.options?.width ?? 720
  const brand = await getBrandAssets() // best-effort：失败则署名只出文字链接
  const host = document.createElement('div')
  // 离屏但需参与布局（不能 display:none，否则 html2canvas 量不到尺寸）。
  host.setAttribute('style', `position:fixed; left:-99999px; top:0; width:${width}px; z-index:-1;`)
  host.innerHTML = buildCardHtml(msg.conversation, {
    width,
    theme: msg.options?.theme,
    locale: msg.options?.locale,
    brand: { website: brand.website?.dataUrl, plugin: brand.plugin?.dataUrl },
  })
  document.body.appendChild(host)
  try {
    const card = host.firstElementChild as HTMLElement
    // ❌ 长对话坑：卡片高度 × scale 超 canvas 单边上限（Chrome ~32767px）→ canvas 无效、toBlob 返回 null。
    // 旧版「按高度压 scale」会把宽度也压没（720×0.14≈102px，全糊）。
    // 对策：保持清晰（固定 2x 超采样、正常宽度），把过高的卡片【按高度切成多张 PNG】——
    // 每片高度 ≤ MAX_DIM；切片超过上限则截断并提示用户改用 PDF/Word（长图本不适合超长对话）。
    const SCALE = 2 // 固定 2x 超采样，保证清晰（不再据高度压缩）
    const MAX_DIM = 30000 // 单张 PNG 像素高度上限（< Chrome 32767，留余量）
    const MAX_SLICES = 10 // 最多切几张，超出则截断（避免超长对话产出几十张巨图）
    const sliceCss = Math.floor(MAX_DIM / SCALE) // 每片对应的 CSS 高度（15000）
    const cardHeight = card.scrollHeight || card.offsetHeight || host.scrollHeight || 1
    const totalSlices = Math.ceil(cardHeight / sliceCss)
    const slices = Math.min(totalSlices, MAX_SLICES)
    const truncated = totalSlices > MAX_SLICES

    const urls: string[] = []
    for (let i = 0; i < slices; i++) {
      const y = i * sliceCss
      const h = Math.min(sliceCss, cardHeight - y)
      // 按纵向条带裁切：html2canvas 用 y/height 只渲该区段 → 每张 canvas 尺寸 = width×h（×SCALE），不超上限。
      const canvas = await html2canvas(card, {
        backgroundColor: msg.options?.theme === 'dark' ? '#0b1220' : '#ffffff',
        scale: SCALE,
        useCORS: true,
        logging: false,
        width,
        height: h,
        y,
        windowWidth: width,
        windowHeight: cardHeight,
      })
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
      if (!blob) {
        throw new Error(
          `图片导出失败：渲染尺寸 ${canvas.width}×${canvas.height}px 超出浏览器画布上限。` +
            `建议改用 PDF / Word 导出，或用「选择导出」只导部分消息。`,
        )
      }
      urls.push(URL.createObjectURL(blob))
      console.log(`[AIChatSnapper] 图片分片 ${i + 1}/${slices}：${(blob.size / 1024).toFixed(0)} KB, ${canvas.width}×${canvas.height}`)
    }
    return { type: 'IMAGE_RENDERED', urls, truncated }
  } finally {
    host.remove()
  }
}

chrome.runtime.onMessage.addListener((raw, _sender, sendResponse) => {
  const msg = raw as OffscreenRequest
  const render =
    msg?.type === 'RENDER_PDF'
      ? renderPdf(msg)
      : msg?.type === 'RENDER_DOCX'
        ? renderDocx(msg)
        : msg?.type === 'RENDER_DOCX_B64'
          ? renderDocxB64(msg)
          : msg?.type === 'RENDER_IMAGE'
            ? renderImage(msg)
            : null
  if (!render) return false // 不是给 offscreen 的，放行给其它监听者
  render
    .then(sendResponse)
    .catch((e) => {
      console.error('[AIChatSnapper] 渲染失败：', e)
      sendResponse({ type: 'ERROR', message: e instanceof Error ? e.message : String(e) })
    })
  return true
})

console.log('[AIChatSnapper] offscreen PDF/Word/Image renderer ready')
