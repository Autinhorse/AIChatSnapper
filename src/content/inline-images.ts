// 在【页面上下文】把对话里的 http(s) 图片抓成 data URL 内联进模型，使 PDF/Word/Markdown/预览
// 能真正嵌入图片（而非链接占位）。**必须在 content script 跑**——跨域取图字节要页面上下文的 CORS
// 能力（SW/offscreen 无任意跨域权限，见 CLAUDE.md「跨域图片取字节」）。best-effort：取不到 / 超限的
// 图保留原 URL，下游退回链接占位。带容量上限，避免模型膨胀撞 sendMessage / storage.local 配额。

import type { Conversation, ContentBlock } from '@/shared/conversation'

const MAX_IMAGES = 30 // 最多内联几张
const MAX_IMAGE_BYTES = 2_000_000 // 单图上限（超大跳过）
const MAX_TOTAL_BYTES = 6_000_000 // 总预算（保 preview 的 chrome.storage.local 不超额）

/** 跨域取图 → data URL（CORS no-store，绕开无 CORS 头的缓存命中）。失败返回 null。 */
async function fetchAsDataUrl(url: string): Promise<{ dataUrl: string; bytes: number } | null> {
  try {
    const res = await fetch(url, { mode: 'cors', cache: 'no-store' })
    if (!res.ok) return null
    const blob = await res.blob()
    if (!blob.type.startsWith('image/') || blob.size > MAX_IMAGE_BYTES || blob.size === 0) return null
    const dataUrl = await new Promise<string | null>((resolve) => {
      const r = new FileReader()
      r.onload = () => resolve(typeof r.result === 'string' ? r.result : null)
      r.onerror = () => resolve(null)
      r.readAsDataURL(blob)
    })
    return dataUrl ? { dataUrl, bytes: blob.size } : null
  } catch {
    return null // 跨域无 CORS / 网络失败 → 保留原 URL
  }
}

/** 收集所有 http(s) 图片块（含 quote/thinking 嵌套），按出现顺序。 */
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

/** 就地把对话里的图片 src 替换为 data URL（受 MAX_* 上限约束）。best-effort、永不抛错。 */
export async function inlineImages(conv: Conversation): Promise<void> {
  const blocks = collectImageBlocks(conv).slice(0, MAX_IMAGES)
  let total = 0
  // 串行：便于累计总预算、避免一次性并发拉大量大图。
  for (const b of blocks) {
    if (total >= MAX_TOTAL_BYTES) break
    const r = await fetchAsDataUrl(b.src)
    if (r && total + r.bytes <= MAX_TOTAL_BYTES) {
      b.src = r.dataUrl
      total += r.bytes
    }
  }
}
