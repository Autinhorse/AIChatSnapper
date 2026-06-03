// 图片 URL → data URL（字节嵌入导出）。SW 与 content script 共用：两者都有 fetch / createImageBitmap /
// OffscreenCanvas / btoa。差异仅在【在哪取】：
//  • 同源平台签名图（如 chatgpt.com/backend-api/estuary/content?sig=…）：SW fetch 缺 Referer/sec-fetch 头
//    被 Cloudflare 挂起（实测 include 超时、omit 403）→ 必须在 content script（页面上下文，同源 + cookie +
//    正确 Referer，免 CORS）取。
//  • 跨域图床 CDN（oaiusercontent / flagcdn …）：content fetch 受页面 origin CORS 限制；SW + host_permissions
//    或公共 CORS(omit) 才能取。
// 故编排层（background/inline-images.ts）按 URL 是否与页面同源分流到两处，本模块提供共用的取字节逻辑。

const MAX_ORIGINAL_BYTES = 20_000_000 // 单图原始下载上限（异常大图跳过，防拉爆）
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

/**
 * 嗅探图片真实 MIME（魔术字节）。
 * ⚠ 关键：ChatGPT 生成图的 backend-api/estuary/content 等端点常返回 `application/octet-stream` 等
 *   【非 image/* 的 content-type】——不能据 content-type 判断是不是图，否则会把真图误拒。故取字节后按
 *   字节头嗅探，既用于剔除非图（HTML 错误页），也用于修正 data URL 的 MIME。
 */
function sniffMime(b: Uint8Array): string | null {
  if (b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png'
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (b.length >= 4 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'image/gif'
  if (b.length >= 2 && b[0] === 0x42 && b[1] === 0x4d) return 'image/bmp'
  if (b.length >= 12 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp'
  // SVG / XML 起始（'<?xml' / '<svg' / '<!--'）→ 视为 SVG。
  if (b.length >= 2 && b[0] === 0x3c && (b[1] === 0x3f || b[1] === 0x73 || b[1] === 0x21)) return 'image/svg+xml'
  return null
}

/** 大图降采样 + 重压（OffscreenCanvas）。生成图常 1536px 数 MB → 缩成几百 KB，全部能嵌且 PDF 不臃肿。 */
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

/** 单次取图（指定 credentials 策略）。成功返回原始 Blob；失败返回 {error} 字符串（供日志定位）。 */
async function tryFetchBlob(url: string, credentials: RequestCredentials): Promise<Blob | { error: string }> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), FETCH_TIMEOUT_MS)
  try {
    const res = await fetch(url, { cache: 'no-store', credentials, signal: ctl.signal })
    if (!res.ok) return { error: `HTTP ${res.status} [${credentials}]` }
    const raw = await res.blob()
    if (raw.size === 0) return { error: `空响应 [${credentials}]` }
    if (raw.size > MAX_ORIGINAL_BYTES) return { error: `过大 ${(raw.size / 1e6).toFixed(1)}MB [${credentials}]` }
    return raw // ⚠ 不在此处按 content-type 拒绝——交给字节嗅探裁决（backend-api 常非 image/*）
  } catch (e) {
    return { error: `${e instanceof Error ? e.name : '失败'} [${credentials}]` }
  } finally {
    clearTimeout(timer)
  }
}

export interface FetchedImage {
  dataUrl: string
  bytes: number
}

/**
 * 读取页面中【已加载的 `<img>` 像素】→ data URL（content script 专用，需 DOM）。
 * ⚠ 为什么优于 fetch：ChatGPT 签名图 `estuary/content?sig=` 的 `<img>` 能加载显示，但 `fetch()` 取会 403
 *   （`fetch` 的 `Sec-Fetch-Dest: empty` ≠ `<img>` 的 `image`，服务器据此拒绝；且签名可能单次）。这些图既然
 *   已在页面解码显示，直接把元素绘到 canvas 读像素即可——【同源图不污染 canvas】，绕开整个 fetch 被拒问题。
 *   跨域无 CORS 图绘 canvas 会污染 → convertToBlob 抛 SecurityError → 返回 null（上层退回 fetch 路径）。
 * 顺带降采样（长边 >1280 缩）+ 统一输出 JPEG，与 fetch 路径一致。
 */
export async function imageElementToDataUrl(img: HTMLImageElement | null): Promise<FetchedImage | null> {
  if (!img || !img.complete || !img.naturalWidth || !img.naturalHeight) return null
  const scale = Math.min(1, DOWNSCALE_MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.max(1, Math.round(img.naturalWidth * scale))
  const h = Math.max(1, Math.round(img.naturalHeight * scale))
  try {
    const canvas = new OffscreenCanvas(w, h)
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = '#fff' // JPEG 无 alpha → 透明区铺白
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 })
    return { dataUrl: `data:image/jpeg;base64,${abToBase64(await blob.arrayBuffer())}`, bytes: blob.size }
  } catch {
    return null // 跨域污染 canvas（SecurityError）→ 退回 fetch
  }
}

/**
 * 取图 → data URL（带超时 + 降采样 + 魔术字节判图）。按 `credsOrder` 依次尝试 credentials 策略，
 * 任一成功即用（如 SW 用 ['include','omit'] 覆盖签名图/公共 CORS 图；content script 同源用 ['include']）。
 * 失败返回 null（保留原 URL 退占位）；`onError` 回调用于日志定位。
 */
export async function fetchImageAsDataUrl(
  url: string,
  credsOrder: RequestCredentials[] = ['include', 'omit'],
  onError?: (msg: string) => void,
): Promise<FetchedImage | null> {
  let raw: Blob | null = null
  const errs: string[] = []
  for (const cred of credsOrder) {
    const r = await tryFetchBlob(url, cred)
    if (r instanceof Blob) {
      raw = r
      break
    }
    errs.push(r.error)
  }
  if (!raw) {
    onError?.(`取字节失败 ${url.slice(0, 90)} → ${errs.join('; ')}`)
    return null
  }
  const head = new Uint8Array(await raw.slice(0, 16).arrayBuffer())
  const sniffed = sniffMime(head)
  if (!sniffed && !(raw.type || '').startsWith('image/')) {
    onError?.(`取到字节但非图片（嗅探失败，type=${raw.type || '空'}）：${url.slice(0, 90)}`)
    return null // HTML 错误页 / 重定向页等
  }
  const blob = await shrink(raw)
  const buf = await blob.arrayBuffer()
  const mime = sniffMime(new Uint8Array(buf.slice(0, 16))) ?? (blob.type || sniffed || 'image/jpeg')
  return { dataUrl: `data:${mime};base64,${abToBase64(buf)}`, bytes: blob.size }
}
