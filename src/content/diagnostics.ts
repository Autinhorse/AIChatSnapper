// 解析失败诊断：生成【匿名化】的 DOM 结构片段，供用户知情同意后手动反馈给我们定位选择器失效。
// 隐私红线（本产品核心承诺）：绝不包含任何对话正文——所有文本节点替换为 `·text(N)` 占位、
// 去掉所有可能含内容的属性（href/src/alt/title/value/aria-label…），只保留调试选择器所需的
// 结构性属性（标签名、class、role、data-*）。

// 仅保留这些「非 data-」属性；其余一律删除。data-* 一律保留（含 data-message-id 等结构线索）。
const KEEP_ATTRS = new Set(['class', 'role', 'dir', 'aria-expanded'])
// 直接整体移除的非结构/可能含敏感内容的元素。
const DROP_SELECTOR = 'script,style,svg,noscript,link,img,picture,source,video,audio,canvas,iframe,object,embed'
const MAX_LEN = 60_000

function sanitizeNode(node: Node): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const len = (node.nodeValue ?? '').trim().length
    node.nodeValue = len > 0 ? `·text(${len})` : ''
    return
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return
  const el = node as Element
  for (const attr of Array.from(el.attributes)) {
    if (!KEEP_ATTRS.has(attr.name) && !attr.name.startsWith('data-')) el.removeAttribute(attr.name)
  }
  Array.from(el.childNodes).forEach(sanitizeNode)
}

/** 生成匿名化结构片段。root 优先取主对话区，取不到退回 body；超长截断。 */
export function collectDiagnostics(platform: string): string {
  const source = document.querySelector('main') ?? document.body
  const clone = source.cloneNode(true) as HTMLElement
  clone.querySelectorAll(DROP_SELECTOR).forEach((n) => n.remove())
  sanitizeNode(clone)

  let html = clone.outerHTML.replace(/\n\s*\n/g, '\n')
  if (html.length > MAX_LEN) html = `${html.slice(0, MAX_LEN)}\n<!-- …truncated… -->`
  const header = `<!-- AIChatSnapper 诊断（已匿名，无对话正文） platform=${platform} host=${location.host} ua=${navigator.userAgent.slice(0, 80)} -->`
  return `${header}\n${html}`
}
