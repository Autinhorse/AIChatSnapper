// 在【Service Worker】编排把对话里的 http(s) 图片抓成 data URL 内联进模型，使 PDF/Word/Markdown
// 能真正嵌入图片（而非链接占位）。best-effort：取不到 / 超限的图保留原 URL。
//
// 取字节分两路（按图片 URL 是否与平台页面同源分流）：
//  • 同源平台签名图（如 chatgpt.com/backend-api/estuary/content?sig=…）→【委托 content script 在页面上下文取】：
//    SW fetch 缺 Referer/sec-fetch 头被平台 Cloudflare 挂起（实测 include 超时 15s、omit 403）；content script
//    同源 fetch 带 cookie + 正确 Referer、免 CORS，能取到。故这类图根本不在 SW 取（避免逐张 15s 挂死）。
//  • 跨域图床 CDN（*.oaiusercontent.com / flagcdn …）→【SW fetch】：content fetch 受页面 origin CORS 限制；
//    SW + 图床 host 权限（已授权）或公共 CORS(omit) 才能取。图床权限改为【按需申请的 optional_host_permissions】
//    （popup 导出前按平台申请，见 shared/permissions.ts + image-hosts.ts）；未授权 → fetch 被 CORS 拦 → 退占位。

import type { Conversation, ContentBlock } from '@/shared/conversation'
import { fetchImageAsDataUrl } from '@/shared/image-fetch'
import { isFaviconSrc } from '@/shared/image-hosts'
import { sendToTab } from '@/shared/messages'

const MAX_IMAGES = 40
const MAX_TOTAL_BYTES = 24_000_000 // 降采样后的总预算（每张几百 KB → 几十张也够）

function collectImageBlocks(conv: Conversation): Extract<ContentBlock, { type: 'image' }>[] {
  const out: Extract<ContentBlock, { type: 'image' }>[] = []
  const walk = (blocks: ContentBlock[]): void => {
    for (const b of blocks) {
      if (b.type === 'image') {
        // http(s)：跨域 CDN 走 SW / 同源走 content；blob:（Gemini 生成图）只能在页面上下文读 → content script。
        // favicon / 站点图标服务图（引文来源小图标）跳过——无 CORS 头取字节必失败、只刷报错（抽取一般已滤，双保险）。
        if (/^(https?:|blob:)/i.test(b.src) && !isFaviconSrc(b.src)) out.push(b)
      } else if (b.type === 'quote' || b.type === 'thinking') walk(b.blocks)
    }
  }
  conv.messages.forEach((m) => walk(m.content))
  return out
}

function safeOrigin(url: string): string | null {
  try {
    return new URL(url).origin
  } catch {
    return null
  }
}

/**
 * 就地把对话里的图片 src 替换为 data URL（受上限约束）。best-effort、永不抛错。
 * @param ctx 平台页面信息：tabId + tabUrl，用于把【同源图】委托给页面里的 content script 取字节。
 *            缺失（无对话 tab）时同源图无法取（退占位），跨域图仍走 SW。
 */
export async function inlineImages(conv: Conversation, ctx?: { tabId?: number; tabUrl?: string }): Promise<void> {
  const blocks = collectImageBlocks(conv).slice(0, MAX_IMAGES)
  if (!blocks.length) return
  const pageOrigin = ctx?.tabUrl ? safeOrigin(ctx.tabUrl) : null

  // 先把【所有】显示中的图委托 content script【读页面里已加载的 <img> 像素】——这是最可靠路径：图已解码在
  // 页面上，绕过签名图 fetch 被 403（<img> 能显示但 fetch 的 Sec-Fetch/Referer 不同被拒，含 Perplexity S3 生成图）。
  // 同源 / CORS 干净加载的跨域图读像素不污染 canvas 即取到；污染的（非 crossorigin 跨域图）由下面 SW fetch 兜底。
  const allUrls = Array.from(new Set(blocks.map((b) => b.src)))
  const fromTab = new Map<string, { dataUrl: string; bytes: number }>()
  if (ctx?.tabId && allUrls.length) {
    const res = await sendToTab(ctx.tabId, { type: 'FETCH_IMAGES', urls: allUrls })
    if (res.type === 'IMAGES_FETCHED') {
      for (const [url, v] of Object.entries(res.map)) fromTab.set(url, v)
    } else {
      console.warn('[AIChatSnapper] content script 取图失败（页面未就绪？）：', res.type === 'ERROR' ? res.message : res.type)
    }
  }

  // ChatGPT backend-api 签名图（chatgpt.com/backend-api/estuary?sig=…）：SW fetch 缺 Referer/Sec-Fetch 头
  // 被 Cloudflare 挂 15s 超时 / 403，必须由 content script 读 <img> 像素，SW 不重试。
  // 其他「看起来同源、实际 302 重定向到跨域 CDN」的图（如 Kimi apiv2-files/sign-obj/ → *.moonshot.cn CDN）：
  // content fetch 受页面 CORS 限制失败（TypeError）、canvas 被污染；SW + host_permissions 跟随重定向可取到。
  const SKIP_SW_RE = /chatgpt\.com\/backend-api\/estuary/

  let total = 0
  let ok = 0
  for (const b of blocks) {
    if (total >= MAX_TOTAL_BYTES) break
    let got: { dataUrl: string; bytes: number } | null = fromTab.get(b.src) ?? null
    if (!got && !SKIP_SW_RE.test(b.src)) {
      // content 未取到（canvas 污染 / 重定向跨域 CDN / 跨域无 CORS）→ SW 两段式凭据兜底。
      // include：跟随重定向 + 携带 cookie（签名图需要）；omit：公共 CORS 图（ACAO:*，免白名单）。
      got = await fetchImageAsDataUrl(b.src, ['include', 'omit'], (m) => console.warn('[AIChatSnapper] ' + m))
    }
    if (got && total + got.bytes <= MAX_TOTAL_BYTES) {
      b.src = got.dataUrl
      total += got.bytes
      ok++
    }
  }
  console.log(`[AIChatSnapper] 图片内联：${ok}/${blocks.length} 成功（${(total / 1024).toFixed(0)} KB；委托页面 ${allUrls.length}/页面 ${pageOrigin ?? '未知'}）`)
}
