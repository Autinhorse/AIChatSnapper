// 在【Service Worker】把对话里的 http(s) 图片抓成 data URL 内联进模型，使 PDF/Word/Markdown
// 能真正嵌入图片（而非链接占位）。
//
// ⚠ 为什么在 SW 而非 content script：AI 平台的对话图片多在跨域 CDN（如 *.oaiusercontent.com）
// 且不返回 CORS 头。MV3 里【只有扩展上下文（SW）的 fetch 能靠 host_permissions 绕过 CORS】，
// content script 的 fetch 按页面 origin 受 CORS 限制、取不到。故图片字节在 SW 取，且仅 manifest
// host_permissions 列出的图床能成功（见 manifest 的图片 CDN 白名单；未列入的退回链接占位）。
//
// best-effort：取不到 / 超限的图保留原 URL。容量上限防模型膨胀撞 sendMessage 体积。

import type { Conversation, ContentBlock } from '@/shared/conversation'

const MAX_IMAGES = 30
const MAX_IMAGE_BYTES = 2_000_000
const MAX_TOTAL_BYTES = 12_000_000 // SW→offscreen 走消息传递，放宽到 12MB（不经 storage.local）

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

/** SW fetch 图片 → data URL。host_permissions 覆盖的图床绕过 CORS；其余被拦 → null。 */
async function fetchAsDataUrl(url: string): Promise<{ dataUrl: string; bytes: number } | null> {
  try {
    // credentials:'include' → 对 host_permissions 覆盖的域带上 cookie（同源 backend-api 签名图常需登录态）。
    const res = await fetch(url, { cache: 'no-store', credentials: 'include' })
    if (!res.ok) return null
    const blob = await res.blob()
    const type = blob.type || 'image/png'
    if (!type.startsWith('image/') || blob.size === 0 || blob.size > MAX_IMAGE_BYTES) return null
    return { dataUrl: `data:${type};base64,${abToBase64(await blob.arrayBuffer())}`, bytes: blob.size }
  } catch {
    return null // 跨域无 host 权限 / 网络失败 → 保留原 URL
  }
}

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

/** 就地把对话里的图片 src 替换为 data URL（受上限约束）。best-effort、永不抛错。 */
export async function inlineImages(conv: Conversation): Promise<void> {
  const blocks = collectImageBlocks(conv).slice(0, MAX_IMAGES)
  let total = 0
  for (const b of blocks) {
    if (total >= MAX_TOTAL_BYTES) break
    const r = await fetchAsDataUrl(b.src)
    if (r && total + r.bytes <= MAX_TOTAL_BYTES) {
      b.src = r.dataUrl
      total += r.bytes
    }
  }
}
