// 加载打包的品牌 logo（页眉/署名用），产出两种形态：
//   • dataUrl —— PDF（pdfmake images 字典）+ 图片卡片（<img src>）用
//   • docx    —— Word ImageRun 用（字节 + 显示像素 + 类型）
// 仅 offscreen 使用：依赖 fetch + Image（扩展页面可 chrome.runtime.getURL 取打包资源，无需 web_accessible_resources）。
// best-effort + load-once 缓存：任一 logo 加载失败 → 该项 undefined，上层页眉/署名降级为纯文字链接，不中断导出。

import { WEBSITE_LOGO, PLUGIN_LOGO } from '@/shared/branding'
import type { DocxImage } from '@/shared/docx/doc-builder'

const DOCX_LOGO_H = 16 // 页眉内 logo 显示高度(px)，宽按比例（与页眉文字相称，不抢眼）

export interface BrandAssetSet {
  dataUrl: string
  docx: DocxImage
}
export interface BrandAssets {
  website?: BrandAssetSet
  plugin?: BrandAssetSet
}

function abToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let bin = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  return btoa(bin)
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** 取一张打包 logo → dataUrl + DocxImage。失败返回 null（上层降级）。 */
async function loadOne(path: string): Promise<BrandAssetSet | null> {
  try {
    const url = chrome.runtime.getURL(path)
    const buf = await (await fetch(url)).arrayBuffer()
    const bytes = new Uint8Array(buf)
    const dataUrl = `data:image/png;base64,${abToBase64(buf)}`
    // 量自然尺寸 → 按显示高 DOCX_LOGO_H 等比缩（docx ImageRun transformation 用显示像素）。
    const img = await loadImage(dataUrl)
    const natW = img?.naturalWidth || DOCX_LOGO_H
    const natH = img?.naturalHeight || DOCX_LOGO_H
    const height = DOCX_LOGO_H
    const width = Math.max(1, Math.round((natW / natH) * height))
    return { dataUrl, docx: { data: bytes, width, height, type: 'png' } }
  } catch {
    return null
  }
}

let cache: BrandAssets | undefined
/** 加载品牌 logo（load-once）。任一失败则该项缺省，导出降级为纯文字链接。 */
export async function getBrandAssets(): Promise<BrandAssets> {
  if (cache) return cache
  const [website, plugin] = await Promise.all([loadOne(WEBSITE_LOGO), loadOne(PLUGIN_LOGO)])
  cache = { website: website ?? undefined, plugin: plugin ?? undefined }
  return cache
}
