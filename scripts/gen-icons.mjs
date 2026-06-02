// 从根目录的 AIChatSnapper.png（512×512 源图）生成 Chrome 扩展所需的多尺寸图标。
// 用面积平均重采样（area resampling）下采样——比最近邻/双线性更适合缩小，边缘不发糊不锯齿。
// 输出到 public/icons/icon-{size}.png，由 Vite 拷进 dist 根。换图标时替换源 PNG 后 `npm run icons` 重生成。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { PNG } from 'pngjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SRC = resolve(root, 'AIChatSnapper.png')
const OUT_DIR = resolve(root, 'public/icons')
const SIZES = [16, 32, 48, 128]

const src = PNG.sync.read(readFileSync(SRC))

/** 面积平均重采样：目标每个像素覆盖源上一块矩形区域，按覆盖面积加权平均 RGBA（α 预乘避免边缘暗边）。 */
function resample(src, size) {
  const out = new PNG({ width: size, height: size })
  const sx = src.width / size
  const sy = src.height / size
  for (let y = 0; y < size; y++) {
    const y0 = y * sy
    const y1 = y0 + sy
    for (let x = 0; x < size; x++) {
      const x0 = x * sx
      const x1 = x0 + sx
      let r = 0, g = 0, b = 0, a = 0, area = 0
      for (let yy = Math.floor(y0); yy < Math.ceil(y1); yy++) {
        const fy = Math.min(y1, yy + 1) - Math.max(y0, yy)
        for (let xx = Math.floor(x0); xx < Math.ceil(x1); xx++) {
          const fx = Math.min(x1, xx + 1) - Math.max(x0, xx)
          const w = fx * fy
          const i = (yy * src.width + xx) << 2
          const sa = src.data[i + 3] / 255
          r += src.data[i] * sa * w
          g += src.data[i + 1] * sa * w
          b += src.data[i + 2] * sa * w
          a += src.data[i + 3] * w
          area += w
        }
      }
      const o = (y * size + x) << 2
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
for (const size of SIZES) {
  const png = resample(src, size)
  const file = resolve(OUT_DIR, `icon-${size}.png`)
  writeFileSync(file, PNG.sync.write(png))
  console.log(`wrote icons/icon-${size}.png`)
}
console.log(`done (source ${src.width}×${src.height})`)
