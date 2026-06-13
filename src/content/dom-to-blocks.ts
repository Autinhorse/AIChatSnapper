// 通用 DOM → ContentBlock[] 转换器。
// 三大平台的助手消息大多是「Markdown 渲染成的 HTML」（p/pre>code/ul/ol/h*/table/blockquote/
// img/katex），结构高度相似，故抽成共享 walker 供各 Adapter 复用，M3 接 Claude/Gemini 时
// 大幅减少重复。未识别结构降级为 html 块，绝不丢内容（见 ConversationModel 契约）。
//
// 注：本模块随 content_scripts 静态打包注入，是正常 ES 模块，可自由 import——
// 「注入函数自包含约束」只针对 executeScript/toString 注入的代码（本项目此处不涉及）。

import type { ContentBlock, HeadingBlock, ListItem, TableBlock } from '@/shared/conversation'
import { isFaviconSrc } from '@/shared/image-hosts'

/** 把元素的内联内容转成内联 Markdown 文本（粗斜体/代码/链接/删除线/公式就地保留）。 */
export function inlineToText(node: Node): string {
  let out = ''
  node.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      out += child.nodeValue ?? ''
      return
    }
    if (child.nodeType !== Node.ELEMENT_NODE) return
    const el = child as HTMLElement

    // 脚本/样式/模板：textContent 会包含其文本（SSR hydration `<script type="application/json">` 的整段
    // JSON 会被当正文拼进来，用户实测千问生成图回答混入 resource_infos JSON）→ inlineToText 也须跳过
    // （pushBlock 已跳，但这里递归进 default 仍会捞到 script 的文本节点）。
    const t = el.tagName.toLowerCase()
    if (t === 'script' || t === 'style' || t === 'noscript' || t === 'template') return

    // 行内公式 → $latex$（保留原始 LaTeX）。KaTeX(.katex，ChatGPT/Claude) 取 x-tex annotation；
    // Gemini(.math-inline) 取 data-math 属性。
    if (el.classList.contains('katex') || el.classList.contains('math-inline') || el.hasAttribute('data-math')) {
      const tex = mathLatexOf(el)
      out += tex ? `$${tex}$` : (el.textContent ?? '')
      return
    }

    switch (el.tagName.toLowerCase()) {
      case 'br':
        out += '\n'
        break
      case 'code':
        out += '`' + (el.textContent ?? '') + '`'
        break
      case 'strong':
      case 'b':
        out += '**' + inlineToText(el) + '**'
        break
      case 'em':
      case 'i':
        out += '_' + inlineToText(el) + '_'
        break
      case 'del':
      case 's':
        out += '~~' + inlineToText(el) + '~~'
        break
      case 'a': {
        const href = el.getAttribute('href') ?? ''
        const text = inlineToText(el)
        out += href ? `[${text}](${href})` : text
        break
      }
      default:
        out += inlineToText(el)
    }
  })
  return out
}

/** 折叠相邻的同 src 图片块：部分平台（Grok 生成图）用「模糊背景层 <img> + 真图 <img>」同 src 叠放做
 *  视觉效果（`<div class="absolute inset-0"><img></div>` + `<img class="relative z-…">`），walker 会把
 *  两个都抽成 image 块 → 导出时同一张图重复两遍。相邻且 src 完全相同只保留一个（不跨非相邻，避免误并
 *  不同回合里合法复用的同图）。 */
function dedupeAdjacentImages(blocks: ContentBlock[]): ContentBlock[] {
  const out: ContentBlock[] = []
  for (const b of blocks) {
    const prev = out[out.length - 1]
    if (b.type === 'image' && prev?.type === 'image' && prev.src === b.src) continue
    out.push(b)
  }
  return out
}

/** 遍历容器的块级子元素，产出 ContentBlock 序列。 */
export function domToBlocks(root: HTMLElement): ContentBlock[] {
  const blocks: ContentBlock[] = []
  for (const child of Array.from(root.children)) {
    pushBlock(blocks, child as HTMLElement)
  }
  return dedupeAdjacentImages(blocks)
}

// 仅供屏幕阅读器的隐藏标签（如 Gemini 给每条用户消息加的「You said」）。
const SR_ONLY_CLASS = ['sr-only', 'cdk-visually-hidden', 'visually-hidden', 'screen-reader']

function isScreenReaderOnly(el: HTMLElement): boolean {
  const cls = el.className?.toString?.() ?? ''
  return SR_ONLY_CLASS.some((c) => cls.includes(c))
}

// 从（将被跳过的）交互元素里救出内容图片：很多平台把图包在 <button>/role=button 里做「点击放大」
// （如 Gemini 生成图 `<single-image><button class=image-button><img src=blob:…>`）→ 整块跳过会连图一起丢、
// 连占位都没有。只救真正的内容图（http/blob/data，排除 .svg 图标）；复制/工具按钮里多是 svg 图标，不会误命中。
function pushContentImages(out: ContentBlock[], el: HTMLElement): void {
  for (const img of Array.from(el.querySelectorAll('img'))) {
    const src = img.getAttribute('src') ?? ''
    if (/^(https?:|blob:|data:)/i.test(src) && !/\.svg($|\?)/i.test(src) && !isFaviconSrc(src)) {
      out.push({ type: 'image', src, alt: img.getAttribute('alt') ?? '' })
    }
  }
}

// 内联 SVG → svg 块（Claude/Gemini 等只能输出矢量图形/代码渲染，正文里画的 `<svg>`）。图标（小尺寸 + 形状少）跳过。
// 清洗：去 script/foreignObject + 事件处理器属性，补 xmlns；超大（>200KB）丢弃防膨胀。
function svgContentBlock(el: Element): ContentBlock | null {
  // 尺寸/复杂度启发式：内容图（图表/插画）保留；图标（≤一两个 path 且 <48px）跳过。
  const w = parseFloat(el.getAttribute('width') ?? '0')
  const h = parseFloat(el.getAttribute('height') ?? '0')
  // ❗显式小渲染尺寸 = UI 图标，直接跳过（即便 viewBox 坐标系很大）。iconify/Material 等图标库普遍用
  //   `0 0 1024 1024`/`0 0 24 24` 的 viewBox 但实际只渲 16/24px（如 Kimi 表格工具栏的下载/复制图标
  //   `width=16 height=16 viewBox="0 0 1024 1024"`）→ 不能据 viewBox 判「大」，否则图标被当内容图、PDF
  //   fit 放大到页宽。仅当宽高都显式给出且都 <48 才判图标（content 插画总有一维 ≥48 或无显式尺寸）。
  if (w > 0 && h > 0 && w < 48 && h < 48) return null
  let big = w >= 48 && h >= 48
  if (!big) {
    const vb = (el.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number)
    if (vb.length === 4 && Math.max(vb[2], vb[3]) >= 48) big = true
  }
  const shapes = el.querySelectorAll('path,rect,circle,ellipse,line,polygon,polyline,text,image').length
  if (!big && shapes < 4) return null // 小图标 → 跳过
  const clone = el.cloneNode(true) as Element
  clone.querySelectorAll('script, foreignObject').forEach((n) => n.remove())
  const stripOn = (n: Element): void => {
    for (const a of Array.from(n.attributes)) if (/^on/i.test(a.name)) n.removeAttribute(a.name)
  }
  stripOn(clone) // 含根 <svg> 自身（querySelectorAll('*') 不含根）
  clone.querySelectorAll('*').forEach(stripOn)
  if (!clone.getAttribute('xmlns')) clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  const svg = clone.outerHTML
  if (!svg || svg.length > 200000) return null
  const alt = (el.querySelector('title')?.textContent ?? el.getAttribute('aria-label') ?? '').trim()
  return { type: 'svg', svg, ...(alt ? { alt } : {}) }
}

// iframe 里渲染的矢量图：best-effort 读【同源】iframe 的 contentDocument 抽 SVG。
// ⚠ 实测：Gemini `<svg-code-block>` / Claude artifact 的 SVG 都渲在【跨域随机沙箱子域】iframe 里
//   （保存网页会把 src 改写成相对路径误导成「同源」，但 live 实为 `https://<随机>…` 跨域）→ contentDocument
//   不可读（`doc==null` / 抛 SecurityError）→ 跳过。这是矢量路线的硬边界（只能整屏截图=栅格，非本品哲学）。
//   保留本逻辑仅为兜住【真正同源】iframe 的少数情形；跨域静默跳过、绝不抛。
function pushIframeSvg(out: ContentBlock[], el: HTMLElement): void {
  try {
    const doc = (el as HTMLIFrameElement).contentDocument
    if (doc) {
      for (const s of Array.from(doc.querySelectorAll('svg'))) {
        const blk = svgContentBlock(s)
        if (blk) {
          out.push(blk)
          return // 真同源 iframe 抽到图：完成
        }
      }
    }
  } catch {
    /* 跨域 iframe → SecurityError，落到下面的占位 */
  }
  // 跨域/读不到：若是【正文内、有可观尺寸】的 iframe（AI 在独立沙箱面板渲染的图表/artifact）→ 文本占位，
  //   让用户知道这里原本有张图（矢量路线读不到，硬边界）。广告/追踪 iframe 多为 0 尺寸 → 不触发。
  try {
    const r = el.getBoundingClientRect()
    if (r.width >= 120 && r.height >= 80) {
      out.push({ type: 'paragraph', text: '［图表（在独立面板渲染，未能内嵌到导出）］' })
    }
  } catch {
    /* 无布局（jsdom）→ 不出占位 */
  }
}

// ARIA 网格表格 → TableBlock。某些平台不用 `<table>`，而用 `<div role="table"/"grid">` + `role="columnheader"`
// + `role="cell"/"gridcell"`（CSS grid 排版，常【无 role="row"】，靠列数自动换行）。walker 不识别会把每格
// 当独立段落 → 表格散成一行一格（用户实测 Mistral GDP 表）。按列头数把扁平 cells 切成行，重建表格。
function ariaTableBlock(el: HTMLElement): ContentBlock | null {
  const headers = Array.from(el.querySelectorAll('[role="columnheader"]')).map((h) => inlineToText(h as HTMLElement).trim())
  const rowEls = Array.from(el.querySelectorAll('[role="row"]'))
  let rows: string[][]
  if (rowEls.length) {
    // 有显式行容器：各行取其单元格（排除可能并入的表头行——表头已由 columnheader 单列）。
    rows = rowEls
      .map((r) => Array.from(r.querySelectorAll('[role="cell"],[role="gridcell"]')).map((c) => inlineToText(c as HTMLElement).trim()))
      .filter((r) => r.length > 0)
  } else {
    // 无行容器：扁平 cells 按列头数切行。
    const cells = Array.from(el.querySelectorAll('[role="cell"],[role="gridcell"]')).map((c) => inlineToText(c as HTMLElement).trim())
    const cols = headers.length || 1
    rows = []
    for (let i = 0; i < cells.length; i += cols) rows.push(cells.slice(i, i + cols))
  }
  if (!headers.length && !rows.length) return null
  return { type: 'table', headers, rows }
}

function pushBlock(out: ContentBlock[], el: HTMLElement): void {
  const tag = el.tagName.toLowerCase()
  // 脚本/样式/模板：整体丢弃。
  if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'template') return
  if (el.getAttribute('aria-hidden') === 'true') return
  // 内联 display:none 隐藏元素：不渲染→不导出。尤其 SSR hydration 数据藏在 `<div style="display:none">
  // <script type="application/json">…</script></div>`，其 textContent 含整段 JSON，否则会落到下方 html
  // 兜底把 JSON 当内容（用户实测千问生成图回答混入 resource_infos JSON）。仅查内联 style（够覆盖此类；
  // CSS 类隐藏需 getComputedStyle，jsdom 无布局且开销大，不做）。
  if (el.style?.display === 'none') return
  if (isScreenReaderOnly(el)) return
  // ARIA 网格表格（div role=table/grid，无 <table>）→ 重建为 table 块（Mistral GDP 表等）。
  const role = el.getAttribute('role')
  if (role === 'table' || role === 'grid') {
    const t = ariaTableBlock(el)
    if (t) {
      out.push(t)
      return
    }
  }
  // 内联 SVG：内容图保留为 svg 块、图标跳过。（KaTeX/MathJax 的 svg 在 .katex 内，由数学块路径先行截获、不会走到这。）
  if (tag === 'svg') {
    const blk = svgContentBlock(el)
    if (blk) out.push(blk)
    return
  }
  // iframe：同源沙箱 iframe 里渲染的矢量图（Gemini svg-code-block）→ 读 contentDocument 抽 SVG；跨域跳过。
  if (tag === 'iframe') {
    pushIframeSvg(out, el)
    return
  }
  // 交互按钮：通常是复制/工具按钮（跳过），但可能包裹内容图（lightbox）→ 先救图再跳过其余内容。
  if (tag === 'button' || el.getAttribute('role') === 'button') {
    pushContentImages(out, el)
    return
  }


  // 代码块包裹元素：ChatGPT/Claude 等把 <pre> 包在带「语言标签 + 复制按钮」的容器里。
  // 若某元素（非 pre 本身）内含 <pre> 且 pre 之外的文本很短（只是语言标签/按钮），
  // 整体当作一个代码块，丢掉标签/按钮污染。高层容器（含正文）outside 文本长，不会误命中。
  if (tag !== 'pre') {
    const pre = el.querySelector('pre')
    if (pre) {
      const codeText = (pre.querySelector('code') ?? pre).textContent ?? ''
      const outside = (el.textContent ?? '').replace(codeText, '').trim()
      if (outside.length <= 30) {
        emitCode(out, pre)
        return
      }
    }
  }

  // 块级公式：元素本身是块公式，或它只是「包裹单个块公式」的容器。
  // ⚠️ 绝不能因为容器「碰巧含有」块公式就整体塌缩——Claude 的 .standard-markdown 正文把多个
  //    katex-display 与段落并列作直接子节点；若用 `:scope > .katex-display` 命中整个容器，会把
  //    整段正文塌缩成第一个公式、丢掉其余段落与公式（实测最后一条助手消息只剩 E=mc²，见 §四）。
  //    故只在「单个块公式 + 公式外文本极短」时塌缩，否则落到 default 递归、各 katex-display 子节点各自成块。
  const mathEl = displayMathTarget(el)
  if (mathEl) {
    const tex = mathLatexOf(mathEl)
    if (tex) {
      out.push({ type: 'math', latex: tex })
      return
    }
  }

  switch (tag) {
    case 'p': {
      const text = inlineToText(el).trim()
      if (text) out.push({ type: 'paragraph', text })
      // ❌ <p> 内可能嵌内容图：Grok 把生成图卡片（div 套 div 套 <img>）塞进 <p> 里 → inlineToText 只取内联
      // 文本、不处理 <img> → 图整个被无视（真机实测 inBubble/inRCM 都 true 仍抽 0）。把 <p> 内的内容图救出来
      // （http/blob/data 非 svg；背景层+真图的重复由 domToBlocks 出口 dedupeAdjacentImages 折叠）。
      pushContentImages(out, el)
      break
    }
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6': {
      const level = Number(tag[1]) as HeadingBlock['level']
      out.push({ type: 'heading', level, text: inlineToText(el).trim() })
      break
    }
    case 'pre':
      emitCode(out, el)
      break
    case 'ul':
    case 'ol':
      out.push({ type: 'list', ordered: tag === 'ol', items: listItems(el) })
      break
    case 'blockquote':
      out.push({ type: 'quote', blocks: domToBlocks(el) })
      break
    case 'table':
      out.push(tableBlock(el))
      break
    case 'img': {
      // favicon / 站点图标服务图（搜索引文来源小图标）非内容、取字节必失败 → 不收。
      const imgSrc = el.getAttribute('src') ?? ''
      if (!isFaviconSrc(imgSrc)) out.push({ type: 'image', src: imgSrc, alt: el.getAttribute('alt') ?? '' })
      break
    }
    case 'hr':
      break
    default: {
      // 容器（div/figure/section…）：先尝试递归其子元素
      if (el.children.length > 0) {
        const before = out.length
        for (const child of Array.from(el.children)) pushBlock(out, child as HTMLElement)
        if (out.length > before) break
      }
      // 叶子：有文本→段落；无文本但确有内容（如纯媒体）→ html 兜底；空元素→丢弃。
      const text = inlineToText(el).trim()
      if (text) out.push({ type: 'paragraph', text })
      else if ((el.textContent ?? '').trim()) out.push({ type: 'html', html: el.outerHTML })
    }
  }
}

function listItems(listEl: HTMLElement): ListItem[] {
  const items: ListItem[] = []
  for (const li of Array.from(listEl.children)) {
    if (li.tagName.toLowerCase() !== 'li') continue
    const liEl = li as HTMLElement
    const sub = Array.from(liEl.children).find((c) => /^(ul|ol)$/.test(c.tagName.toLowerCase())) as
      | HTMLElement
      | undefined
    // 取文本时排除嵌套子列表
    const clone = liEl.cloneNode(true) as HTMLElement
    clone.querySelectorAll('ul,ol').forEach((n) => n.remove())
    const item: ListItem = { text: inlineToText(clone).trim() }
    if (sub) {
      item.sublist = { type: 'list', ordered: sub.tagName.toLowerCase() === 'ol', items: listItems(sub) }
    }
    items.push(item)
  }
  return items
}

function tableBlock(table: HTMLElement): TableBlock {
  const headers: string[] = []
  table.querySelectorAll(':scope > thead th, :scope > thead td').forEach((th) => {
    headers.push(inlineToText(th).trim())
  })
  const rows: string[][] = []
  table.querySelectorAll(':scope > tbody > tr').forEach((tr) => {
    const cells: string[] = []
    tr.querySelectorAll(':scope > td, :scope > th').forEach((td) => cells.push(inlineToText(td).trim()))
    rows.push(cells)
  })
  return { type: 'table', headers, rows }
}

// 取代码文本并【还原换行】。坑：ChatGPT 用 CodeMirror 渲染代码块，每行是 `<span>…</span><br>`
// （行间换行是 <br> 元素，不是 \n 文本节点）；其它编辑器用 `<div class="cm-line">…</div>` 按行成块。
// 这两种结构下 `textContent` 都不含 \n → 多行代码 / ASCII 框线表会被拼成一行（用户实测乱码）。
// 故按结构补换行：<br> → \n；块级行容器（div/p/.cm-line）结尾补 \n。无这些结构时退化为纯 textContent。
function codeTextOf(el: Element): string {
  let out = ''
  const walk = (node: Node): void => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        out += child.nodeValue ?? ''
        return
      }
      if (child.nodeType !== Node.ELEMENT_NODE) return
      const e = child as HTMLElement
      const tag = e.tagName.toLowerCase()
      if (tag === 'br') {
        out += '\n'
        return
      }
      walk(e)
      // 块级行容器结尾补换行（CodeMirror 的 .cm-line / 通用 div/p），避免相邻行黏连。
      if ((tag === 'div' || tag === 'p' || e.classList.contains('cm-line')) && !out.endsWith('\n')) {
        out += '\n'
      }
    })
  }
  walk(el)
  return out
}

function emitCode(out: ContentBlock[], pre: Element): void {
  const code = pre.querySelector('code')
  const text = codeTextOf(code ?? pre)
  out.push({ type: 'code', language: codeLang(code), code: text.replace(/\n$/, '') })
}

function codeLang(code: Element | null): string | null {
  if (!code) return null
  const m = /language-([\w+-]+)/.exec(code.className)
  return m ? m[1] : null
}

/**
 * 若 el 是块级公式本体、或仅包裹单个块公式的容器（公式之外文本极短），返回该公式元素；否则 null。
 * 用于把「`<p><span class=katex-display>$$..$$</span></p>` 这类纯包裹层」识别为块公式，
 * 同时避免把含多个公式 + 正文的 markdown 容器整体误判为单个公式（见 pushBlock 注释）。
 */
function displayMathTarget(el: HTMLElement): Element | null {
  if (el.classList.contains('math-block') || el.classList.contains('katex-display')) return el
  const displays = el.querySelectorAll(':scope > .katex-display, :scope > .math-block')
  if (displays.length !== 1) return null
  const inner = displays[0]
  const outside = (el.textContent ?? '').replace(inner.textContent ?? '', '').trim()
  return outside.length <= 10 ? inner : null
}

/** 从含 KaTeX 的元素里取原始 LaTeX（`<annotation encoding="application/x-tex">`）。 */
function annotationTex(el: Element): string | null {
  const a = el.querySelector('annotation[encoding="application/x-tex"]')
  const tex = a?.textContent?.trim()
  return tex ? tex : null
}

/** 取元素的原始 LaTeX：优先 data-math 属性（Gemini），否则 x-tex annotation（KaTeX）。 */
function mathLatexOf(el: Element): string | null {
  const dm = el.getAttribute('data-math')
  if (dm && dm.trim()) return dm.trim()
  const inner = el.querySelector('[data-math]')?.getAttribute('data-math')
  if (inner && inner.trim()) return inner.trim()
  return annotationTex(el)
}
