// 从根目录的品牌源 PNG 生成导出文件页眉/署名用的小尺寸 logo。
// 网站图标 brand-icon-v5.png → public/brand/website-64.png；插件图标 AIChatSnapper.png → public/brand/plugin-64.png。
// 用面积平均重采样（同 gen-icons.mjs）——缩小不发糊不锯齿。支持非正方形源（按宽高比缩到目标高）。
// 换品牌图：替换源 PNG → `npm run brand` → `npm run build`。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { PNG } from 'pngjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = resolve(root, 'public/brand')
const TARGET_H = 64 // 显示约 16px 高 logo，留 4x 余量保清晰

// 源 PNG → 输出文件名（页眉两组图标）。
const JOBS = [
  { src: 'brand-icon-v5.png', out: 'website-64.png' },
  { src: 'AIChatSnapper.png', out: 'plugin-64.png' },
]

/** 面积平均重采样到 w×h（α 预乘避免边缘暗边）。同 gen-icons，但 w/h 独立支持非正方形。 */
function resample(src, w, h) {
  const out = new PNG({ width: w, height: h })
  const sx = src.width / w
  const sy = src.height / h
  for (let y = 0; y < h; y++) {
    const y0 = y * sy
    const y1 = y0 + sy
    for (let x = 0; x < w; x++) {
      const x0 = x * sx
      const x1 = x0 + sx
      let r = 0, g = 0, b = 0, a = 0, area = 0
      for (let yy = Math.floor(y0); yy < Math.ceil(y1); yy++) {
        const fy = Math.min(y1, yy + 1) - Math.max(y0, yy)
        for (let xx = Math.floor(x0); xx < Math.ceil(x1); xx++) {
          const fx = Math.min(x1, xx + 1) - Math.max(x0, xx)
          const wgt = fx * fy
          const i = (yy * src.width + xx) << 2
          const sa = src.data[i + 3] / 255
          r += src.data[i] * sa * wgt
          g += src.data[i + 1] * sa * wgt
          b += src.data[i + 2] * sa * wgt
          a += src.data[i + 3] * wgt
          area += wgt
        }
      }
      const o = (y * w + x) << 2
      const alpha = a / area
      const an = alpha / 255 || 1 // 还原非预乘色；全透明像素避免除零
      out.data[o] = Math.round(r / area / an)
      out.data[o + 1] = Math.round(g / area / an)
      out.data[o + 2] = Math.round(b / area / an)
      out.data[o + 3] = Math.round(alpha)
    }
  }
  return out
}

mkdirSync(OUT_DIR, { recursive: true })
for (const { src, out } of JOBS) {
  const png = PNG.sync.read(readFileSync(resolve(root, src)))
  const targetW = Math.max(1, Math.round((png.width / png.height) * TARGET_H)) // 按宽高比缩，正方形即 64×64
  const resampled = resample(png, targetW, TARGET_H)
  writeFileSync(resolve(OUT_DIR, out), PNG.sync.write(resampled))
  console.log(`wrote brand/${out} (${targetW}×${TARGET_H}, source ${src} ${png.width}×${png.height})`)
}
console.log('done')
