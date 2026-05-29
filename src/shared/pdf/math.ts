// LaTeX → SVG（MathJax v3，liteAdaptor，无需 DOM）。仅 offscreen 使用并注入给 doc-definition
// 的 renderMath 回调，使 doc-definition 保持纯净（测试不拉 MathJax）。
// 依赖打包期 define 的 PACKAGE_VERSION（见 vite.config）。
import { mathjax } from 'mathjax-full/js/mathjax.js'
import { TeX } from 'mathjax-full/js/input/tex.js'
import { SVG } from 'mathjax-full/js/output/svg.js'
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js'
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js'
import { AllPackages } from 'mathjax-full/js/input/tex/AllPackages.js'

const adaptor = liteAdaptor()
RegisterHTMLHandler(adaptor)
const doc = mathjax.document('', {
  InputJax: new TeX({ packages: AllPackages }),
  OutputJax: new SVG({ fontCache: 'none' }), // none：每个公式 SVG 自包含，便于 pdfmake 独立渲染
})

// 公式视觉字号（pt）。viewBox 宽以 1000 单位/em 计 → 宽度(pt)=vbW/1000*MATH_PT。
const MATH_PT = 11

export interface MathSvg {
  svg: string
  width: number
}

/** TeX → SVG（去掉 ex 单位的 width/height/style，保留 viewBox 供 pdfmake 按 width 缩放）。 */
export function texToSvg(latex: string, display: boolean): MathSvg | null {
  try {
    const node = doc.convert(latex, { display })
    // convert() 返回 <mjx-container>…<svg/>…</mjx-container>；pdfmake 要求字符串以 <svg> 开头，
    // 故抽出内层 svg 元素（fontCache:'none' → 字形内联为 path，无 use/defs，svg-to-pdfkit 兼容）。
    const sm = /<svg\b[\s\S]*<\/svg>/.exec(adaptor.outerHTML(node))
    if (!sm) return null
    let svg = sm[0]
    const vb = /viewBox="[\d.eE+-]+ [\d.eE+-]+ ([\d.eE+-]+) [\d.eE+-]+"/.exec(svg)
    const vbW = vb ? parseFloat(vb[1]) : 1000
    const width = Math.max(4, (vbW / 1000) * MATH_PT)
    svg = svg
      .replace(/(<svg[^>]*?)\s+width="[^"]*"/, '$1')
      .replace(/(<svg[^>]*?)\s+height="[^"]*"/, '$1')
      .replace(/(<svg[^>]*?)\s+style="[^"]*"/, '$1')
    return { svg, width }
  } catch {
    return null
  }
}
