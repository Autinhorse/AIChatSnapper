// data URL → docx ImageRun 所需字节 + 显示尺寸 + 类型。仅 offscreen 使用：依赖 Image / canvas（有 DOM）。
// 与 doc-builder 分层：doc-builder 纯函数不吃 DOM（vitest 可测），本模块由 offscreen 动态 import，
// 把结果预解析成 Map 注入 buildDocx 的同步查表 renderImage（同 math-png 的套路）。
//
// 图片字节由 SW（inline-images.ts）已 fetch+降采样成 base64 data URL 写回 block.src，多为 image/jpeg；
// 小图可能保留原 png/gif/webp。docx ImageRun 只支持 jpg/png/gif/bmp → 这些类型直接复用原字节，
// 其余（webp/未知）用 canvas 重编码为 PNG（offscreen 有 canvas，浏览器能解码即可嵌入）。

import type { DocxImage } from './doc-builder'

const MAX_W = 600 // 显示像素上限：docx 内容区约 522pt≈696px，留余量；超宽图等比缩到此宽

/** data URL 的 mime → docx ImageRun 直接支持的类型；不支持（webp/svg 等）返回 null（走 canvas 重编码）。 */
function mimeToType(mime: string): DocxImage['type'] | null {
  const m = mime.toLowerCase()
  if (m.includes('png')) return 'png'
  if (m.includes('jpeg') || m.includes('jpg')) return 'jpg'
  if (m.includes('gif')) return 'gif'
  if (m.includes('bmp')) return 'bmp'
  return null
}

/** base64 → Uint8Array（offscreen 有 atob；逐字符填充）。 */
function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

// 单图解码超时：个别 data URL 的 Image【既不 onload 也不 onerror】（畸形/超大字节）会永久挂起 await
// → 整个离屏 docx 渲染卡到 90s 看门狗才报错。加超时把「挂死」降级成「该图返回 null（文本占位）」，不拖垮整篇。
const IMAGE_DECODE_TIMEOUT_MS = 10_000

/** 加载 data URL 为 HTMLImageElement（量自然尺寸 / 必要时 canvas 重编码）。失败/超时返回 null。 */
function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    let done = false
    const finish = (v: HTMLImageElement | null): void => {
      if (done) return
      done = true
      clearTimeout(timer)
      resolve(v)
    }
    const timer = setTimeout(() => finish(null), IMAGE_DECODE_TIMEOUT_MS)
    img.onload = () => finish(img)
    img.onerror = () => finish(null)
    img.src = src
  })
}

/** 用 canvas 把已解码的图重编码为 PNG 字节（webp/未知类型走此路）。 */
async function canvasPng(img: HTMLImageElement, w: number, h: number): Promise<Uint8Array | null> {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, w, h)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null
  } catch {
    return null
  }
}

/**
 * data URL → DocxImage（字节 + 显示像素尺寸 + 类型）。失败返回 null（上层降级为文本占位）。
 * 仅处理 base64 data URL（inline-images 产出的都是）；http(s) 链接由 doc-builder 出可点超链接占位。
 */
export async function dataUrlToImage(src: string): Promise<DocxImage | null> {
  const comma = src.indexOf(',')
  if (!src.startsWith('data:') || comma < 0) return null
  const header = src.slice(5, comma) // 如 "image/jpeg;base64"
  const img = await loadImage(src)
  if (!img) return null
  const natW = img.naturalWidth || 1
  const natH = img.naturalHeight || 1
  const scale = Math.min(1, MAX_W / natW)
  const width = Math.max(1, Math.round(natW * scale))
  const height = Math.max(1, Math.round(natH * scale))

  // 直接支持的类型 + base64 → 复用原字节（保持 JPEG 紧凑，不无谓 png 重编码膨胀）。
  const type = mimeToType(header.split(';')[0])
  if (type && /;base64/i.test(header)) {
    try {
      return { data: decodeBase64(src.slice(comma + 1)), type, width, height }
    } catch {
      /* 解码失败 → 落到 canvas 重编码 */
    }
  }
  // 不支持的类型（webp 等）或字节解码失败 → canvas 重编码为 PNG。
  const png = await canvasPng(img, natW, natH)
  return png ? { data: png, type: 'png', width, height } : null
}
