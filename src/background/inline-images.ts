// 在【Service Worker】把对话里的 http(s) 图片抓成 data URL 内联进模型，使 PDF/Word/Markdown
// 能真正嵌入图片（而非链接占位）。
//
// ⚠ 为什么在 SW 而非 content script：AI 平台的对话图片多在跨域 CDN（如 *.oaiusercontent.com）
// 且不返回 CORS 头。MV3 里【只有扩展上下文（SW）的 fetch 能靠 host_permissions 绕过 CORS】，
// content script 的 fetch 按页面 origin 受 CORS 限制、取不到。故图片字节在 SW 取，且仅 manifest
// host_permissions 列出的图床能成功（见 manifest 的图片 CDN 白名单；未列入的退回链接占位）。
//
// best-effort：取不到 / 超限的图保留原 URL。容量上限防模型膨胀撞 sendMessage 体积。

import type { Conversation, ContentBlock } from '@/shared/conversation'

const MAX_IMAGES = 40
const MAX_ORIGINAL_BYTES = 20_000_000 // 原图下载上限（异常大图跳过，防拉爆）
const MAX_TOTAL_BYTES = 24_000_000 // 降采样后的总预算（每张几百 KB → 几十张也够）
const FETCH_TIMEOUT_MS = 15_000 // 单图取图超时（防个别图挂死拖垮整次导出）
const DOWNSCALE_MAX_EDGE = 1280 // 长边超此值降采样（PDF 页宽约 515pt，1280px 足够清晰）

/** ArrayBuffer → base64（SW 无 FileReader；分块 btoa 防爆栈）。 */
function abToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let bin = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(bin)
}

/** 大图降采样 + 重压（OffscreenCanvas，SW 可用）。生成图常 1536px 数 MB → 缩成几百 KB，全部能嵌且 PDF 不臃肿。 */
async function shrink(blob: Blob): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(blob)
    const scale = Math.min(1, DOWNSCALE_MAX_EDGE / Math.max(bmp.width, bmp.height))
    const w = Math.max(1, Math.round(bmp.width * scale))
    const h = Math.max(1, Math.round(bmp.height * scale))
    const canvas = new OffscreenCanvas(w, h)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff' // JPEG 无 alpha → 透明区铺白，避免变黑
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(bmp, 0, 0, w, h)
    bmp.close()
    const jpeg = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 })
    // 取更小者：没缩小且原图本就更小（PNG 线稿等）→ 保留原图；否则用重压的 JPEG。
    return scale === 1 && blob.size <= jpeg.size ? blob : jpeg
  } catch {
    return blob // createImageBitmap 不支持（如 SVG）→ 原样
  }
}

/** SW fetch 图片 → data URL（带超时 + 降采样）。host_permissions 覆盖的域绕 CORS；其余被拦 → null。 */
async function fetchAsDataUrl(url: string): Promise<{ dataUrl: string; bytes: number } | null> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), FETCH_TIMEOUT_MS)
  try {
    // credentials:'include' → 对 host_permissions 覆盖的域带上 cookie（同源 backend-api 签名图常需登录态）。
    const res = await fetch(url, { cache: 'no-store', credentials: 'include', signal: ctl.signal })
    if (!res.ok) return null
    const raw = await res.blob()
    if (!(raw.type || '').startsWith('image/') || raw.size === 0 || raw.size > MAX_ORIGINAL_BYTES) return null
    const blob = await shrink(raw)
    const type = blob.type || 'image/jpeg'
    return { dataUrl: `data:${type};base64,${abToBase64(await blob.arrayBuffer())}`, bytes: blob.size }
  } catch {
    return null // 超时 / 跨域无 host 权限 / 网络失败 → 保留原 URL
  } finally {
    clearTimeout(timer)
  }
}

function collectImageBlocks(conv: Conversation): Extract<ContentBlock, { type: 'image' }>[] {
  const out: Extract<ContentBlock, { type: 'image' }>[] = []
  const walk = (blocks: ContentBlock[]): void => {
    for (const b of blocks) {
      if (b.type === 'image') {
        if (/^https?:/i.test(b.src)) out.push(b)
      } else if (b.type === 'quote' || b.type === 'thinking') walk(b.blocks)
    }
  }
  conv.messages.forEach((m) => walk(m.content))
  return out
}

/** 就地把对话里的图片 src 替换为 data URL（受上限约束）。best-effort、永不抛错。 */
export async function inlineImages(conv: Conversation): Promise<void> {
  const blocks = collectImageBlocks(conv).slice(0, MAX_IMAGES)
  let total = 0
  for (const b of blocks) {
    if (total >= MAX_TOTAL_BYTES) break
    const r = await fetchAsDataUrl(b.src)
    if (r && total + r.bytes <= MAX_TOTAL_BYTES) {
      b.src = r.dataUrl
      total += r.bytes
    }
  }
}
