// LaTeX → PNG（块级公式，Word 内嵌图片用）。仅 offscreen 使用：依赖 canvas / Image（有 DOM）。
// 复用 pdf/math 的 MathJax→SVG（texToSvg），再在 canvas 上光栅化为 PNG。
// 与 doc-builder 分层：doc-builder 纯函数不吃 MathJax/canvas（vitest 可测），本模块由 offscreen 动态 import。

import { texToSvg } from '@/shared/pdf/math'
import type { MathPng } from './doc-builder'

const PX_PER_PT = 96 / 72
const SCALE = 3 // 超采样，避免公式在 Word 里发虚

/** 把（带显式像素尺寸的）SVG 字符串光栅化为 PNG 字节。 */
async function rasterize(svg: string, w: number, h: number): Promise<Uint8Array> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const img = new Image()
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('SVG 光栅化失败'))
      img.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('无 2D canvas 上下文')
    ctx.fillStyle = '#ffffff' // 白底：避免 Word 深色背景下黑字公式不可见
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('canvas.toBlob 返回空')
    return new Uint8Array(await blob.arrayBuffer())
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** 块级公式 LaTeX → PNG（含显示像素尺寸）。失败返回 null（上层降级为 Unicode 文本）。 */
export async function texToPng(latex: string): Promise<MathPng | null> {
  const r = texToSvg(latex, true)
  if (!r) return null
  // texToSvg 已剥掉 width/height/style，仅留 viewBox → 取宽高比，并按显示宽算高。
  const vb = /viewBox="[\d.eE+-]+ [\d.eE+-]+ ([\d.eE+-]+) ([\d.eE+-]+)"/.exec(r.svg)
  const vbW = vb ? parseFloat(vb[1]) : 1000
  const vbH = vb ? parseFloat(vb[2]) : 500
  const wPx = Math.max(8, r.width * PX_PER_PT)
  const hPx = Math.max(6, wPx * (vbH / vbW))
  // 给 SVG 加显式像素尺寸 + 黑色 currentColor（MathJax path 用 currentColor 填充）供 Image 正确光栅化。
  const sized = r.svg.replace(/<svg\b/, `<svg style="color:#000" width="${Math.round(wPx * SCALE)}" height="${Math.round(hPx * SCALE)}"`)
  try {
    const data = await rasterize(sized, Math.round(wPx * SCALE), Math.round(hPx * SCALE))
    return { data, width: Math.round(wPx), height: Math.round(hPx) }
  } catch {
    return null
  }
}
